"""Pure deterministic Tax Audit flags (40A(3), 43B(h), CGST 17(5)) & Form 3CD summary."""

from collections.abc import Sequence
from decimal import Decimal
from typing import Literal

from pydantic import Field

from src.core.evidence import Amount, FrozenModel, canonical_digest
from src.modules.reconcile.statutory_docs import FinancialYear, NonEmptyText

_CASH_LIMIT_DEFAULT = Decimal("10000.00")
_CASH_LIMIT_TRANSPORT = Decimal("35000.00")
_MSME_WRITTEN_LIMIT_DAYS = 45
_MSME_NO_AGREEMENT_LIMIT_DAYS = 15

BlockedITCCategory = Literal[
    "none",
    "motor_vehicle",
    "food_and_beverage",
    "club_membership",
    "personal_consumption",
    "works_contract_immovable",
]


class ExpenseAuditEntry(FrozenModel):
    voucher_ref: NonEmptyText
    vendor_name: NonEmptyText
    amount: Amount
    payment_mode: Literal["bank", "cash", "upi", "cheque"] = "bank"
    is_transport_operator: bool = False
    is_msme_micro_or_small: bool = False
    has_written_msme_agreement: bool = True
    days_outstanding: int = Field(default=0, ge=0)
    gst_itc_claimed: Amount = Decimal("0.00")
    blocked_itc_category: BlockedITCCategory = "none"


class TaxAuditFlag(FrozenModel):
    clause: Literal["3CD-21(d)-40A(3)", "3CD-26-43B(h)", "CGST-17(5)"]
    voucher_ref: str
    vendor_name: str
    flagged_amount: Amount
    reason: str


class Form3CDClauseSummary(FrozenModel):
    financial_year: FinancialYear
    client_label: NonEmptyText
    flag_count: int = Field(ge=0)
    disallowed_40a3_total: Amount
    disallowed_43bh_total: Amount
    blocked_itc_17_5_total: Amount
    basis_digest: str
    flags: tuple[TaxAuditFlag, ...]


def evaluate_tax_audit_flags(
    *,
    financial_year: str,
    client_label: str,
    entries: Sequence[ExpenseAuditEntry],
) -> Form3CDClauseSummary:
    """Evaluate Sec 40A(3), Sec 43B(h), and CGST Sec 17(5) audit flags for Form 3CD."""
    flags: list[TaxAuditFlag] = []
    total_40a3 = Decimal("0.00")
    total_43bh = Decimal("0.00")
    total_17_5 = Decimal("0.00")

    for entry in entries:
        cash_limit = _CASH_LIMIT_TRANSPORT if entry.is_transport_operator else _CASH_LIMIT_DEFAULT
        if entry.payment_mode == "cash" and entry.amount > cash_limit:
            total_40a3 += entry.amount
            flags.append(
                TaxAuditFlag(
                    clause="3CD-21(d)-40A(3)",
                    voucher_ref=entry.voucher_ref,
                    vendor_name=entry.vendor_name,
                    flagged_amount=entry.amount,
                    reason=f"Cash payment exceeds INR {cash_limit:,.0f} limit u/s 40A(3).",
                )
            )

        if entry.is_msme_micro_or_small:
            msme_limit = (
                _MSME_WRITTEN_LIMIT_DAYS
                if entry.has_written_msme_agreement
                else _MSME_NO_AGREEMENT_LIMIT_DAYS
            )
            if entry.days_outstanding > msme_limit:
                total_43bh += entry.amount
                flags.append(
                    TaxAuditFlag(
                        clause="3CD-26-43B(h)",
                        voucher_ref=entry.voucher_ref,
                        vendor_name=entry.vendor_name,
                        flagged_amount=entry.amount,
                        reason=(
                            f"MSME payable outstanding {entry.days_outstanding} days "
                            f"(limit {msme_limit} days) u/s 43B(h)."
                        ),
                    )
                )

        if entry.blocked_itc_category != "none" and entry.gst_itc_claimed > Decimal("0.00"):
            total_17_5 += entry.gst_itc_claimed
            flags.append(
                TaxAuditFlag(
                    clause="CGST-17(5)",
                    voucher_ref=entry.voucher_ref,
                    vendor_name=entry.vendor_name,
                    flagged_amount=entry.gst_itc_claimed,
                    reason=f"ITC blocked under CGST Sec 17(5) ({entry.blocked_itc_category}).",
                )
            )

    digest = canonical_digest(
        (
            "form3cd_audit_v1",
            financial_year,
            client_label,
            str(total_40a3),
            str(total_43bh),
            str(total_17_5),
            tuple((f.clause, f.voucher_ref, str(f.flagged_amount)) for f in flags),
        )
    )
    return Form3CDClauseSummary(
        financial_year=financial_year,
        client_label=client_label,
        flag_count=len(flags),
        disallowed_40a3_total=total_40a3.quantize(Decimal("0.01")),
        disallowed_43bh_total=total_43bh.quantize(Decimal("0.01")),
        blocked_itc_17_5_total=total_17_5.quantize(Decimal("0.01")),
        basis_digest=digest,
        flags=tuple(flags),
    )
