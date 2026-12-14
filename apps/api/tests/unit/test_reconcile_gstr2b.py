"""Unit tests for GSTR-2B reconciliation and deterministic Tax Audit rules."""

from decimal import Decimal

from src.modules.reconcile.engine import (
    GSTFindingStatus,
    GSTInvoiceRecord,
    detect_audit_flags,
    reconcile_gstr2b,
)

SUPPLIER_A = "27AAPFU0939F1Z5"
SUPPLIER_B = "29AABCU9603R1ZM"
RECIPIENT = "27AAACT2727Q1ZW"


def test_reconcile_gstr2b_categorizes_all_four_buckets() -> None:
    books = [
        GSTInvoiceRecord(
            supplier_gstin=SUPPLIER_A,
            recipient_gstin=RECIPIENT,
            return_period="2026-04",
            invoice_number="inv-01",
            taxable_value=Decimal("1000.00"),
            cgst=Decimal("90.00"),
            sgst=Decimal("90.00"),
        ),
        GSTInvoiceRecord(
            supplier_gstin=SUPPLIER_B,
            recipient_gstin=RECIPIENT,
            return_period="2026-04",
            invoice_number="INV-02",
            taxable_value=Decimal("2000.00"),
            igst=Decimal("360.00"),
        ),
        GSTInvoiceRecord(
            supplier_gstin=SUPPLIER_A,
            recipient_gstin=RECIPIENT,
            return_period="2026-04",
            invoice_number="INV-03",
            taxable_value=Decimal("500.00"),
            cgst=Decimal("45.00"),
            sgst=Decimal("45.00"),
        ),
    ]
    gstr2b = [
        GSTInvoiceRecord(
            supplier_gstin=SUPPLIER_A,
            recipient_gstin=RECIPIENT,
            return_period="2026-04",
            invoice_number="INV-01",
            taxable_value=Decimal("1000.00"),
            cgst=Decimal("90.50"),
            sgst=Decimal("90.50"),  # within INR 1 tolerance
        ),
        GSTInvoiceRecord(
            supplier_gstin=SUPPLIER_B,
            recipient_gstin=RECIPIENT,
            return_period="2026-04",
            invoice_number="INV-02",
            taxable_value=Decimal("2000.00"),
            igst=Decimal("180.00"),  # mismatch
        ),
        GSTInvoiceRecord(
            supplier_gstin=SUPPLIER_B,
            recipient_gstin=RECIPIENT,
            return_period="2026-04",
            invoice_number="INV-04",
            taxable_value=Decimal("1000.00"),
            igst=Decimal("180.00"),
        ),
    ]

    report = reconcile_gstr2b(
        return_period="2026-04",
        recipient_gstin=RECIPIENT,
        purchase_register=books,
        gstr2b_entries=gstr2b,
    )
    assert report.matched_count == 1
    assert report.mismatch_count == 1
    assert report.missing_in_2b_count == 1
    assert report.missing_in_books_count == 1
    by_inv = {f.invoice_number: f.status for f in report.findings}
    assert by_inv["INV-01"] == GSTFindingStatus.MATCHED
    assert by_inv["INV-02"] == GSTFindingStatus.AMOUNT_MISMATCH
    assert by_inv["INV-03"] == GSTFindingStatus.MISSING_IN_2B
    assert by_inv["INV-04"] == GSTFindingStatus.MISSING_IN_BOOKS


def test_detect_audit_flags_catches_40a3_43bh_and_17_5() -> None:
    flags = detect_audit_flags(
        reference="CASH-VCH-99",
        amount=Decimal("15000.00"),
        payment_mode="Cash",
        is_msme_vendor=True,
        days_unpaid=60,
        blocked_itc_category=True,
    )
    codes = {flag.code for flag in flags}
    assert codes == {
        "SEC_40A_3_CASH",
        "SEC_43B_H_MSME_OVERDUE",
        "SEC_17_5_BLOCKED_ITC",
    }
