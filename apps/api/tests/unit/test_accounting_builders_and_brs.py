"""Unit tests for Purchase/Bank voucher builders, Tier-1 rules, and BRS recon."""

from datetime import date
from decimal import Decimal

from src.modules.accounting.engine import (
    build_bank_entry_voucher,
    build_purchase_invoice_voucher,
)
from src.modules.clients.api import match_tier1_rule
from src.modules.clients.models import MappingRule
from src.modules.reconcile.engine import (
    BankTxMatchStatus,
    BankTxnForRecon,
    BookPaymentRecord,
    GSTInvoiceRecord,
    reconcile_bank_vs_books,
)


def test_build_purchase_invoice_voucher_balances_taxes() -> None:
    inv = GSTInvoiceRecord(
        supplier_gstin="27AAPFU0939F1Z5",
        recipient_gstin="27AAACT2727Q1ZW",
        return_period="2026-04",
        invoice_number="INV-99",
        taxable_value=Decimal("1000.00"),
        cgst=Decimal("90.00"),
        sgst=Decimal("90.00"),
    )
    vch = build_purchase_invoice_voucher(
        voucher_date="20260405",
        supplier_ledger="AWS India Pvt Ltd",
        expense_ledger="Cloud Hosting",
        invoice=inv,
    )
    assert vch.voucher_type == "Purchase"
    assert len(vch.lines) == 4
    debits = sum((line.amount for line in vch.lines if line.is_debit), Decimal("0.00"))
    credits = sum((line.amount for line in vch.lines if not line.is_debit), Decimal("0.00"))
    assert debits == credits == Decimal("1180.00")


def test_build_bank_entry_voucher_payment_and_receipt() -> None:
    pay = build_bank_entry_voucher(
        client_id=1,
        row_no=1,
        txn_date=date(2026, 4, 2),
        narration="UPI ZOMATO",
        reference="UPI-1",
        bank_ledger="HDFC Bank",
        counterparty_ledger="Staff Welfare",
        debit=Decimal("500.00"),
        credit=Decimal("0.00"),
    )
    assert pay.voucher_type == "Payment"
    assert pay.lines[0].ledger_name == "Staff Welfare" and pay.lines[0].is_debit is True

    rec = build_bank_entry_voucher(
        client_id=1,
        row_no=2,
        txn_date=date(2026, 4, 3),
        narration="NEFT CUSTOMER",
        reference="NEFT-2",
        bank_ledger="HDFC Bank",
        counterparty_ledger="Acme Customer",
        debit=Decimal("0.00"),
        credit=Decimal("2500.00"),
    )
    assert rec.voucher_type == "Receipt"
    assert rec.lines[0].ledger_name == "HDFC Bank" and rec.lines[0].is_debit is True


def test_match_tier1_rule_prefers_longest_specific_token() -> None:
    rules = [
        MappingRule(
            id=1,
            client_id=1,
            match_token="AMAZON",
            ledger_name="Office Supplies",
            voucher_type="Payment",
            hit_count=50,
        ),
        MappingRule(
            id=2,
            client_id=1,
            match_token="AMAZON WEB SERVICES",
            ledger_name="Cloud Hosting",
            voucher_type="Payment",
            hit_count=2,
        ),
    ]
    matched = match_tier1_rule("NEFT/AMAZON WEB SERVICES INDIA", rules)
    assert matched is not None
    assert matched.ledger_name == "Cloud Hosting"


def test_reconcile_bank_vs_books_all_buckets() -> None:
    report = reconcile_bank_vs_books(
        account_masked="XXXXXX1234",
        period_label="2026-04",
        bank_lines=[
            BankTxnForRecon(reference="REF-1", debit=Decimal("1000.00")),
            BankTxnForRecon(reference="REF-2", debit=Decimal("2500.00")),
            BankTxnForRecon(reference="REF-3", debit=Decimal("700.00")),
        ],
        ledger_payments=[
            BookPaymentRecord(reference="REF-1", party_name="Vendor A", amount=Decimal("1000.00")),
            BookPaymentRecord(reference="REF-2", party_name="Vendor B", amount=Decimal("2400.00")),
            BookPaymentRecord(reference="REF-4", party_name="Vendor C", amount=Decimal("900.00")),
        ],
    )
    assert report.matched_count == 1
    assert report.mismatch_count == 1
    assert report.unmatched_bank_count == 1
    assert report.unmatched_ledger_count == 1
    by_ref = {f.reference: f.status for f in report.findings}
    assert by_ref["REF-1"] == BankTxMatchStatus.MATCHED
    assert by_ref["REF-2"] == BankTxMatchStatus.AMOUNT_MISMATCH
    assert by_ref["REF-3"] == BankTxMatchStatus.UNMATCHED_BANK
    assert by_ref["REF-4"] == BankTxMatchStatus.UNMATCHED_LEDGER
