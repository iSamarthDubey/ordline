"""Pure deterministic GSTR-2B reconciliation and Tax Audit rule flags."""

from collections.abc import Sequence
from datetime import date
from decimal import Decimal
from enum import StrEnum
from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from src.core.evidence import Amount, FrozenModel, canonical_digest

GSTIN = Annotated[
    str, Field(pattern=r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
]
ReturnPeriod = Annotated[str, Field(pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")]
InvoiceNumber = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)
]


class GSTFindingStatus(StrEnum):
    MATCHED = "matched"
    AMOUNT_MISMATCH = "amount_mismatch"
    MISSING_IN_2B = "missing_in_2b"
    MISSING_IN_BOOKS = "missing_in_books"


class GSTInvoiceRecord(FrozenModel):
    supplier_gstin: GSTIN
    recipient_gstin: GSTIN
    return_period: ReturnPeriod
    invoice_number: InvoiceNumber
    taxable_value: Amount
    igst: Amount = Decimal("0.00")
    cgst: Amount = Decimal("0.00")
    sgst: Amount = Decimal("0.00")

    @property
    def total_tax(self) -> Decimal:
        return (self.igst + self.cgst + self.sgst).quantize(Decimal("0.01"))


class GSTReconciliationFinding(FrozenModel):
    supplier_gstin: GSTIN
    invoice_number: InvoiceNumber
    status: GSTFindingStatus
    books_tax: Amount
    gstr2b_tax: Amount
    tax_delta: Decimal
    detail: str


class GSTReconciliationReport(FrozenModel):
    return_period: ReturnPeriod
    recipient_gstin: GSTIN
    release_status: Literal["draft"] = "draft"
    matched_count: int = Field(ge=0)
    mismatch_count: int = Field(ge=0)
    missing_in_2b_count: int = Field(ge=0)
    missing_in_books_count: int = Field(ge=0)
    total_books_tax: Amount
    total_statement_tax: Amount
    sum_absolute_tax_deltas: Amount
    basis_digest: str
    findings: tuple[GSTReconciliationFinding, ...]


def _index_invoices(
    rows: Sequence[GSTInvoiceRecord], recipient_gstin: str, return_period: str
) -> dict[tuple[str, str], GSTInvoiceRecord]:
    invoices: dict[tuple[str, str], GSTInvoiceRecord] = {}
    for row in rows:
        if (row.recipient_gstin, row.return_period) != (recipient_gstin, return_period):
            raise ValueError(
                "All normalized invoices must belong to the selected recipient and period."
            )
        key = (row.supplier_gstin, row.invoice_number.upper())
        if key in invoices:
            raise ValueError(
                "Resolve repeated invoice references in each source before comparison."
            )
        invoices[key] = row
    return invoices


def reconcile_gstr2b(
    *,
    return_period: str,
    recipient_gstin: str,
    purchase_register: Sequence[GSTInvoiceRecord],
    gstr2b_entries: Sequence[GSTInvoiceRecord],
    tolerance: Decimal = Decimal("1.00"),
) -> GSTReconciliationReport:
    """Compare invoice amounts within a declared recipient and reconciliation period."""
    date.fromisoformat(f"{return_period}-01")
    if not purchase_register and not gstr2b_entries:
        raise ValueError("Provide invoices from at least one reconciliation source.")
    books_by_key = _index_invoices(purchase_register, recipient_gstin, return_period)
    gstr_by_key = _index_invoices(gstr2b_entries, recipient_gstin, return_period)
    all_keys = sorted(set(books_by_key) | set(gstr_by_key))
    findings: list[GSTReconciliationFinding] = []

    for key in all_keys:
        book = books_by_key.get(key)
        g2b = gstr_by_key.get(key)
        gstin, inv_no = key
        if book is not None and g2b is None:
            findings.append(
                GSTReconciliationFinding(
                    supplier_gstin=gstin,
                    invoice_number=inv_no,
                    status=GSTFindingStatus.MISSING_IN_2B,
                    books_tax=book.total_tax,
                    gstr2b_tax=Decimal("0.00"),
                    tax_delta=book.total_tax,
                    detail="Invoice booked in purchase register but absent from GSTR-2B.",
                )
            )
        elif book is None and g2b is not None:
            findings.append(
                GSTReconciliationFinding(
                    supplier_gstin=gstin,
                    invoice_number=inv_no,
                    status=GSTFindingStatus.MISSING_IN_BOOKS,
                    books_tax=Decimal("0.00"),
                    gstr2b_tax=g2b.total_tax,
                    tax_delta=-g2b.total_tax,
                    detail="Invoice appears in GSTR-2B but missing from purchase register.",
                )
            )
        elif book is not None and g2b is not None:
            delta = (book.total_tax - g2b.total_tax).quantize(Decimal("0.01"))
            matched = (
                all(
                    abs(left - right) <= tolerance
                    for left, right in (
                        (book.taxable_value, g2b.taxable_value),
                        (book.igst, g2b.igst),
                        (book.cgst, g2b.cgst),
                        (book.sgst, g2b.sgst),
                    )
                )
                and abs(delta) <= tolerance
            )
            findings.append(
                GSTReconciliationFinding(
                    supplier_gstin=gstin,
                    invoice_number=inv_no,
                    status=(
                        GSTFindingStatus.MATCHED if matched else GSTFindingStatus.AMOUNT_MISMATCH
                    ),
                    books_tax=book.total_tax,
                    gstr2b_tax=g2b.total_tax,
                    tax_delta=delta,
                    detail=(
                        "Taxable value and tax components agree within the review tolerance."
                        if matched
                        else "The taxable value, tax components or total tax require review."
                    ),
                )
            )

    total_books_itc = sum((r.total_tax for r in purchase_register), Decimal("0.00")).quantize(
        Decimal("0.01")
    )
    total_2b_itc = sum((r.total_tax for r in gstr2b_entries), Decimal("0.00")).quantize(
        Decimal("0.01")
    )
    unreconciled = sum(
        (abs(f.tax_delta) for f in findings if f.status != GSTFindingStatus.MATCHED),
        Decimal("0.00"),
    ).quantize(Decimal("0.01"))

    digest = canonical_digest(
        (
            "gstr2b_reconcile_v2",
            recipient_gstin,
            return_period,
            tolerance,
            tuple((books_by_key.get(key), gstr_by_key.get(key)) for key in all_keys),
        )
    )

    return GSTReconciliationReport(
        return_period=return_period,
        recipient_gstin=recipient_gstin,
        matched_count=sum(1 for f in findings if f.status == GSTFindingStatus.MATCHED),
        mismatch_count=sum(1 for f in findings if f.status == GSTFindingStatus.AMOUNT_MISMATCH),
        missing_in_2b_count=sum(1 for f in findings if f.status == GSTFindingStatus.MISSING_IN_2B),
        missing_in_books_count=sum(
            1 for f in findings if f.status == GSTFindingStatus.MISSING_IN_BOOKS
        ),
        total_books_tax=total_books_itc,
        total_statement_tax=total_2b_itc,
        sum_absolute_tax_deltas=unreconciled,
        basis_digest=digest,
        findings=tuple(findings),
    )


class AuditFlag(FrozenModel):
    """Deterministic Indian Tax Audit (Form 3CD) & GST exception flag."""

    code: Literal["SEC_40A_3_CASH", "SEC_43B_H_MSME_OVERDUE", "SEC_17_5_BLOCKED_ITC"]
    reference: str
    amount: Amount
    detail: str


def detect_audit_flags(
    *,
    reference: str,
    amount: Amount,
    payment_mode: str,
    is_msme_vendor: bool = False,
    days_unpaid: int = 0,
    blocked_itc_category: bool = False,
) -> tuple[AuditFlag, ...]:
    """Evaluate deterministic Indian statutory audit flags on a transaction."""
    flags: list[AuditFlag] = []
    if payment_mode.strip().lower() == "cash" and amount > Decimal("10000.00"):
        flags.append(
            AuditFlag(
                code="SEC_40A_3_CASH",
                reference=reference,
                amount=amount,
                detail="Cash expenditure exceeds INR 10,000 limit under Section 40A(3).",
            )
        )
    if is_msme_vendor and days_unpaid > 45:
        flags.append(
            AuditFlag(
                code="SEC_43B_H_MSME_OVERDUE",
                reference=reference,
                amount=amount,
                detail="Micro/Small MSME payable overdue beyond 45 days under Section 43B(h).",
            )
        )
    if blocked_itc_category:
        flags.append(
            AuditFlag(
                code="SEC_17_5_BLOCKED_ITC",
                reference=reference,
                amount=amount,
                detail="Input Tax Credit flagged ineligible under CGST Section 17(5).",
            )
        )
    return tuple(flags)


class BankTxMatchStatus(StrEnum):
    MATCHED = "matched"
    AMOUNT_MISMATCH = "amount_mismatch"
    UNMATCHED_BANK = "unmatched_bank"
    UNMATCHED_LEDGER = "unmatched_ledger"


class BankTxnForRecon(FrozenModel):
    reference: str = Field(min_length=1, max_length=120)
    debit: Amount = Decimal("0.00")


class BookPaymentRecord(FrozenModel):
    reference: str = Field(min_length=1, max_length=120)
    party_name: str = Field(min_length=1, max_length=200)
    amount: Amount


class BankReconFinding(FrozenModel):
    reference: str
    status: BankTxMatchStatus
    bank_amount: Amount
    ledger_amount: Amount
    delta: Decimal
    detail: str


class BankReconciliationReport(FrozenModel):
    account_masked: str = Field(min_length=4, max_length=32)
    period_label: str = Field(min_length=1, max_length=120)
    matched_count: int = Field(ge=0)
    mismatch_count: int = Field(ge=0)
    unmatched_bank_count: int = Field(ge=0)
    unmatched_ledger_count: int = Field(ge=0)
    total_bank_debit: Amount
    total_ledger_amount: Amount
    unreconciled_amount: Amount
    basis_digest: str
    findings: tuple[BankReconFinding, ...]


def reconcile_bank_vs_books(
    *,
    account_masked: str,
    period_label: str,
    bank_lines: Sequence[BankTxnForRecon],
    ledger_payments: Sequence[BookPaymentRecord],
    tolerance: Decimal = Decimal("1.00"),
) -> BankReconciliationReport:
    """Reconcile bank debits against book/Tally payments by normalized reference."""
    bank_by_ref: dict[str, Decimal] = {}
    for line in bank_lines:
        if line.debit > Decimal("0.00"):
            key = line.reference.strip().upper()
            bank_by_ref[key] = bank_by_ref.get(key, Decimal("0.00")) + line.debit

    ledger_by_ref: dict[str, Decimal] = {}
    for pay in ledger_payments:
        key = pay.reference.strip().upper()
        ledger_by_ref[key] = ledger_by_ref.get(key, Decimal("0.00")) + pay.amount

    findings: list[BankReconFinding] = []
    for ref in sorted(set(bank_by_ref) | set(ledger_by_ref)):
        b_amt = bank_by_ref.get(ref)
        l_amt = ledger_by_ref.get(ref)
        if b_amt is not None and l_amt is None:
            findings.append(
                BankReconFinding(
                    reference=ref,
                    status=BankTxMatchStatus.UNMATCHED_BANK,
                    bank_amount=b_amt.quantize(Decimal("0.01")),
                    ledger_amount=Decimal("0.00"),
                    delta=b_amt.quantize(Decimal("0.01")),
                    detail="Bank debit has no matching payment entry in books.",
                )
            )
        elif b_amt is None and l_amt is not None:
            findings.append(
                BankReconFinding(
                    reference=ref,
                    status=BankTxMatchStatus.UNMATCHED_LEDGER,
                    bank_amount=Decimal("0.00"),
                    ledger_amount=l_amt.quantize(Decimal("0.01")),
                    delta=-l_amt.quantize(Decimal("0.01")),
                    detail="Book payment entry is not reflected in bank statement.",
                )
            )
        elif b_amt is not None and l_amt is not None:
            delta = (b_amt - l_amt).quantize(Decimal("0.01"))
            matched = abs(delta) <= tolerance
            findings.append(
                BankReconFinding(
                    reference=ref,
                    status=(
                        BankTxMatchStatus.MATCHED
                        if matched
                        else BankTxMatchStatus.AMOUNT_MISMATCH
                    ),
                    bank_amount=b_amt.quantize(Decimal("0.01")),
                    ledger_amount=l_amt.quantize(Decimal("0.01")),
                    delta=delta,
                    detail=(
                        "Bank and books agree within tolerance."
                        if matched
                        else "Bank debit and book amount differ beyond tolerance."
                    ),
                )
            )

    total_bank = sum(bank_by_ref.values(), Decimal("0.00")).quantize(Decimal("0.01"))
    total_books = sum(ledger_by_ref.values(), Decimal("0.00")).quantize(Decimal("0.01"))
    unreconciled = sum(
        (abs(f.delta) for f in findings if f.status != BankTxMatchStatus.MATCHED),
        Decimal("0.00"),
    ).quantize(Decimal("0.01"))
    digest = canonical_digest(
        ("bank_recon_v1", account_masked, period_label, tolerance, findings)
    )
    return BankReconciliationReport(
        account_masked=account_masked,
        period_label=period_label,
        matched_count=sum(1 for f in findings if f.status == BankTxMatchStatus.MATCHED),
        mismatch_count=sum(1 for f in findings if f.status == BankTxMatchStatus.AMOUNT_MISMATCH),
        unmatched_bank_count=sum(
            1 for f in findings if f.status == BankTxMatchStatus.UNMATCHED_BANK
        ),
        unmatched_ledger_count=sum(
            1 for f in findings if f.status == BankTxMatchStatus.UNMATCHED_LEDGER
        ),
        total_bank_debit=total_bank,
        total_ledger_amount=total_books,
        unreconciled_amount=unreconciled,
        basis_digest=digest,
        findings=tuple(findings),
    )
