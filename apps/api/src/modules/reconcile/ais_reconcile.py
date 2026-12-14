"""Income Tax Portal AIS JSON parser + Form 16 vs AIS vs Bank Interest reconciliation."""

import json
from collections.abc import Sequence
from decimal import Decimal, InvalidOperation
from typing import Any

from pydantic import SecretStr

from src.modules.reconcile.statutory_docs import (
    AISData,
    BankInterestSummary,
    FindingSeverity,
    Form16Data,
    ReconciliationFinding,
    ReconciliationReport,
)

_DEFAULT_TOLERANCE = Decimal("1.00")
_CENT = Decimal("0.01")


def _dec(val: Any) -> Decimal:
    if val is None or val == "":
        return Decimal("0.00")
    try:
        return Decimal(str(val)).quantize(_CENT)
    except InvalidOperation:
        raise ValueError(f"Invalid numeric value in AIS JSON: {val!r}") from None


def _normalize_fy(raw: str) -> str:
    cleaned = raw.strip()
    if len(cleaned) == 9 and cleaned[4] == "-":
        return f"{cleaned[:4]}-{cleaned[7:]}"
    return cleaned


def _mask_pan(pan: str) -> str:
    return f"XXXXX{pan[5:]}"


def parse_ais_json(json_text: str) -> AISData:
    """Parse either flat AIS summary JSON or nested IT-Portal AIS JSON into AISData."""
    try:
        raw = json.loads(json_text)
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid AIS JSON payload: {exc}") from None
    if not isinstance(raw, dict):
        raise ValueError("AIS JSON payload must be a JSON object.")

    header = raw.get("header") if isinstance(raw.get("header"), dict) else {}
    profile = raw.get("profile") if isinstance(raw.get("profile"), dict) else {}

    fy = _normalize_fy(
        str(
            raw.get("financial_year")
            or raw.get("financialYear")
            or header.get("financialYear")
            or profile.get("financialYear")
            or ""
        )
    )
    pan = (
        str(
            raw.get("pan")
            or header.get("pan")
            or profile.get("pan")
            or ""
        )
        .strip()
        .upper()
    )
    if not fy or len(pan) != 10:
        raise ValueError("AIS JSON requires valid financial_year and 10-char PAN.")

    nested_items: list[dict[str, Any]] = []
    for key in ("aisDetails", "categories", "tdsDetails", "sftDetails"):
        val = raw.get(key)
        if isinstance(val, list):
            nested_items.extend(item for item in val if isinstance(item, dict))

    if not nested_items:
        return AISData(
            financial_year=fy,
            taxpayer_pan_masked=_mask_pan(pan),
            subject_pan=SecretStr(pan),
            salary_reported=_dec(raw.get("salary_reported")),
            salary_tds_reported=_dec(raw.get("salary_tds_reported")),
            savings_interest=_dec(raw.get("savings_interest")),
            fd_interest=_dec(raw.get("fd_interest")),
            interest_tds_reported=_dec(raw.get("interest_tds_reported")),
            dividend_income=_dec(raw.get("dividend_income")),
        )

    salary = Decimal("0.00")
    salary_tds = Decimal("0.00")
    savings = Decimal("0.00")
    fd_interest = Decimal("0.00")
    interest_tds = Decimal("0.00")
    dividend = Decimal("0.00")

    for entry in nested_items:
        code = (
            str(
                entry.get("infoCode")
                or entry.get("categoryCode")
                or entry.get("secCode")
                or entry.get("description")
                or ""
            )
            .strip()
            .upper()
        )
        amt = _dec(entry.get("reportedAmount") or entry.get("amount") or entry.get("value"))
        tds = _dec(entry.get("tdsDeducted") or entry.get("taxDeducted") or entry.get("tds"))

        if "192" in code or "SALARY" in code:
            salary += amt
            salary_tds += tds
        elif "SAVING" in code or code == "SFT-016":
            savings += amt
            interest_tds += tds
        elif "194A" in code or "TERM" in code or "FD" in code or "DEPOSIT" in code:
            fd_interest += amt
            interest_tds += tds
        elif "DIVIDEND" in code or "SFT-017" in code or code == "194":
            dividend += amt
            interest_tds += tds

    return AISData(
        financial_year=fy,
        taxpayer_pan_masked=_mask_pan(pan),
        subject_pan=SecretStr(pan),
        salary_reported=salary.quantize(_CENT),
        salary_tds_reported=salary_tds.quantize(_CENT),
        savings_interest=savings.quantize(_CENT),
        fd_interest=fd_interest.quantize(_CENT),
        interest_tds_reported=interest_tds.quantize(_CENT),
        dividend_income=dividend.quantize(_CENT),
    )


def _same_subject(left: SecretStr | None, right: SecretStr | None) -> bool:
    return (
        left is not None
        and right is not None
        and left.get_secret_value() == right.get_secret_value()
    )


def _unresolved(
    code: str, label: str, source_a: str, source_b: str, detail: str, *, missing: bool = False
) -> ReconciliationFinding:
    return ReconciliationFinding(
        code=code,
        label=label,
        severity=FindingSeverity.MISSING_SOURCE if missing else FindingSeverity.NOT_COMPARABLE,
        source_a_name=source_a,
        source_a_amount=None,
        source_b_name=source_b,
        source_b_amount=None,
        delta=None,
        detail=detail,
    )


def _compare(
    code: str,
    label: str,
    source_a: str,
    source_b: str,
    amounts: tuple[Decimal | None, Decimal | None],
    tolerance: Decimal,
) -> ReconciliationFinding:
    left, right = amounts
    if left is None or right is None:
        return _unresolved(
            code,
            label,
            source_a,
            source_b,
            "Both sources must state an amount, including explicit zero.",
            missing=True,
        )
    delta = (left - right).quantize(_CENT)
    is_match = abs(delta) <= tolerance
    return ReconciliationFinding(
        code=code,
        label=label,
        severity=FindingSeverity.MATCH if is_match else FindingSeverity.MISMATCH,
        source_a_name=source_a,
        source_a_amount=left.quantize(_CENT),
        source_b_name=source_b,
        source_b_amount=right.quantize(_CENT),
        delta=delta,
        detail=(
            "Within the review tolerance."
            if is_match
            else "The amounts differ beyond the review tolerance."
        ),
    )


def _sum_stated(amounts: Sequence[Decimal | None]) -> Decimal | None:
    if any(amount is None for amount in amounts):
        return None
    return sum((amount for amount in amounts if amount is not None), Decimal(0))


def reconcile_client_records(
    *,
    financial_year: str,
    client_label: str,
    form16: Form16Data | None = None,
    ais: AISData | None = None,
    bank_summaries: Sequence[BankInterestSummary] = (),
    tolerance: Decimal = _DEFAULT_TOLERANCE,
) -> ReconciliationReport:
    """Reconcile Form 16 vs AIS salary/TDS and Bank Interest summaries vs AIS."""
    findings: list[ReconciliationFinding] = []
    if form16 is None or ais is None:
        if form16 is None:
            findings.append(
                _unresolved(
                    "source.missing.form16",
                    "Form 16 missing",
                    "AIS",
                    "Form 16",
                    "Provide Form 16 for the requested taxpayer and year.",
                    missing=True,
                )
            )
        if ais is None:
            findings.append(
                _unresolved(
                    "source.missing.ais",
                    "AIS missing",
                    "Form 16",
                    "AIS",
                    "Provide AIS for the requested taxpayer and year.",
                    missing=True,
                )
            )
    elif form16.financial_year == ais.financial_year == financial_year and _same_subject(
        form16.subject_pan, ais.subject_pan
    ):
        findings.extend(
            (
                _compare(
                    "salary.gross.form16_vs_ais",
                    "Gross salary",
                    "Form 16",
                    "AIS",
                    (form16.gross_salary, ais.salary_reported),
                    tolerance,
                ),
                _compare(
                    "tds.salary.form16_vs_ais",
                    "Salary TDS",
                    "Form 16",
                    "AIS",
                    (form16.tds_deducted, ais.salary_tds_reported),
                    tolerance,
                ),
            )
        )
    else:
        findings.append(
            _unresolved(
                "scope.form16_vs_ais",
                "Salary document scope",
                "Form 16",
                "AIS",
                "Both documents must identify the same taxpayer and requested financial year.",
            )
        )

    if bank_summaries and ais is not None:
        bank_accounts = {
            (bank.bank_name.casefold(), bank.account_masked) for bank in bank_summaries
        }
        if (
            ais.financial_year == financial_year
            and len(bank_accounts) == len(bank_summaries)
            and all(
                bank.financial_year == financial_year
                and _same_subject(bank.subject_pan, ais.subject_pan)
                for bank in bank_summaries
            )
        ):
            findings.extend(
                (
                    _compare(
                        "income.interest.bank_vs_ais",
                        "Bank interest",
                        "Bank summaries",
                        "AIS",
                        (
                            _sum_stated(
                                [
                                    amount
                                    for bank in bank_summaries
                                    for amount in (bank.savings_interest, bank.fd_interest)
                                ]
                            ),
                            _sum_stated([ais.savings_interest, ais.fd_interest]),
                        ),
                        tolerance,
                    ),
                    _compare(
                        "tds.interest.bank_vs_ais",
                        "Bank interest TDS",
                        "Bank summaries",
                        "AIS",
                        (
                            _sum_stated([bank.tds_deducted for bank in bank_summaries]),
                            ais.interest_tds_reported,
                        ),
                        tolerance,
                    ),
                )
            )
        else:
            findings.append(
                _unresolved(
                    "scope.bank_vs_ais",
                    "Bank document scope",
                    "Bank summaries",
                    "AIS",
                    "Verify taxpayer and year, and reconcile repeated account summaries.",
                )
            )

    return ReconciliationReport(
        financial_year=financial_year,
        client_label=client_label,
        findings=tuple(findings),
        mismatch_count=sum(f.severity == FindingSeverity.MISMATCH for f in findings),
        missing_source_count=sum(f.severity == FindingSeverity.MISSING_SOURCE for f in findings),
        not_comparable_count=sum(f.severity == FindingSeverity.NOT_COMPARABLE for f in findings),
        total_unreconciled_amount=sum(
            (
                abs(f.delta)
                for f in findings
                if f.severity == FindingSeverity.MISMATCH and f.delta is not None
            ),
            Decimal(0),
        ),
    )
