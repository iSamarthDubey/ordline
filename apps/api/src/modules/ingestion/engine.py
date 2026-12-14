"""Deterministic Math Gates for extracted Bank Statements and GST Invoices (Zero LLM Math)."""

import re
from collections.abc import Sequence
from datetime import date
from decimal import Decimal

from pydantic import Field, model_validator

from src.core.evidence import Amount, FrozenModel, canonical_digest

_GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
_GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")


def validate_gstin_checksum(gstin: str) -> bool:
    """Validate Indian 15-character GSTIN format and Mod-36 check digit."""
    code = gstin.strip().upper()
    if not _GSTIN_RE.match(code):
        return False
    factor = 1
    total = 0
    mod = len(_GSTIN_CHARS)
    for ch in code[:14]:
        val = _GSTIN_CHARS.index(ch)
        product = val * factor
        factor = 2 if factor == 1 else 1
        total += (product // mod) + (product % mod)
    check_index = (mod - (total % mod)) % mod
    return code[14] == _GSTIN_CHARS[check_index]


class BankStatementRow(FrozenModel):
    """Single extracted row from a bank statement PDF or CSV."""

    row_no: int = Field(ge=1)
    txn_date: date
    narration: str = Field(min_length=1, max_length=1000)
    reference: str | None = Field(default=None, max_length=120)
    debit: Amount = Decimal("0.00")
    credit: Amount = Decimal("0.00")
    balance: Decimal = Field(max_digits=18, decimal_places=2, allow_inf_nan=False)

    @model_validator(mode="after")
    def _single_side(self) -> "BankStatementRow":
        if self.debit > 0 and self.credit > 0:
            raise ValueError(f"Row {self.row_no} cannot have both debit and credit > 0.")
        return self


class BankRowFailure(FrozenModel):
    """Row whose arithmetic does not reconcile with the running balance."""

    row_no: int
    expected_balance: Decimal
    actual_balance: Decimal
    delta: Decimal


class BankStatementVerification(FrozenModel):
    """Deterministic verification outcome for an entire bank statement."""

    verified: bool
    row_count: int = Field(ge=0)
    opening_balance: Decimal
    closing_balance: Decimal
    total_debits: Amount
    total_credits: Amount
    failures: tuple[BankRowFailure, ...]
    basis_digest: str


def verify_bank_statement(
    *,
    opening_balance: Decimal,
    rows: Sequence[BankStatementRow],
    tolerance: Decimal = Decimal("0.00"),
) -> BankStatementVerification:
    """Verify running balance continuity across every row: prev - debit + credit == next."""
    if not rows:
        raise ValueError("Provide at least one extracted bank statement row.")
    ordered = sorted(rows, key=lambda r: r.row_no)
    running = opening_balance.quantize(Decimal("0.01"))
    failures: list[BankRowFailure] = []
    total_dr = Decimal("0.00")
    total_cr = Decimal("0.00")

    for row in ordered:
        expected = (running - row.debit + row.credit).quantize(Decimal("0.01"))
        actual = row.balance.quantize(Decimal("0.01"))
        delta = (actual - expected).quantize(Decimal("0.01"))
        if abs(delta) > tolerance:
            failures.append(
                BankRowFailure(
                    row_no=row.row_no,
                    expected_balance=expected,
                    actual_balance=actual,
                    delta=delta,
                )
            )
        running = actual
        total_dr += row.debit
        total_cr += row.credit

    return BankStatementVerification(
        verified=not failures,
        row_count=len(ordered),
        opening_balance=opening_balance.quantize(Decimal("0.01")),
        closing_balance=running,
        total_debits=total_dr.quantize(Decimal("0.01")),
        total_credits=total_cr.quantize(Decimal("0.01")),
        failures=tuple(failures),
        basis_digest=canonical_digest(("bank_verify_v1", opening_balance, ordered)),
    )


class ExtractedInvoiceMath(FrozenModel):
    """Extracted GST invoice amounts subject to deterministic arithmetic validation."""

    supplier_gstin: str
    invoice_number: str = Field(min_length=1, max_length=60)
    taxable_value: Amount
    igst: Amount = Decimal("0.00")
    cgst: Amount = Decimal("0.00")
    sgst: Amount = Decimal("0.00")
    cess: Amount = Decimal("0.00")
    total_amount: Amount


class InvoiceMathVerification(FrozenModel):
    """Validation result for an extracted invoice before drafting vouchers."""

    valid: bool
    gstin_checksum_valid: bool
    computed_total: Decimal
    stated_total: Decimal
    delta: Decimal
    issues: tuple[str, ...]


def verify_invoice_math(
    invoice: ExtractedInvoiceMath,
    *,
    round_off_tolerance: Decimal = Decimal("1.00"),
) -> InvoiceMathVerification:
    """Verify GSTIN checksum, tax component exclusivity, and invoice total addition."""
    issues: list[str] = []
    gstin_ok = validate_gstin_checksum(invoice.supplier_gstin)
    if not gstin_ok:
        issues.append("invalid_supplier_gstin_checksum")

    if invoice.igst > 0 and (invoice.cgst > 0 or invoice.sgst > 0):
        issues.append("igst_combined_with_cgst_sgst")
    if invoice.cgst != invoice.sgst:
        issues.append("cgst_sgst_mismatch")

    computed = (
        invoice.taxable_value + invoice.igst + invoice.cgst + invoice.sgst + invoice.cess
    ).quantize(Decimal("0.01"))
    stated = invoice.total_amount.quantize(Decimal("0.01"))
    delta = (stated - computed).quantize(Decimal("0.01"))
    if abs(delta) > round_off_tolerance:
        issues.append("invoice_total_mismatch")

    return InvoiceMathVerification(
        valid=not issues,
        gstin_checksum_valid=gstin_ok,
        computed_total=computed,
        stated_total=stated,
        delta=delta,
        issues=tuple(issues),
    )
