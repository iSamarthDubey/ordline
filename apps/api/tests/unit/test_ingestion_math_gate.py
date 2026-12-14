"""Unit tests for Bank Statement and GST Invoice deterministic math gates."""

from datetime import date
from decimal import Decimal

import pytest

from src.modules.ingestion.engine import (
    BankStatementRow,
    ExtractedInvoiceMath,
    validate_gstin_checksum,
    verify_bank_statement,
    verify_invoice_math,
)


def _with_check_digit(prefix_14: str) -> str:
    chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    factor = 1
    total = 0
    for ch in prefix_14:
        product = chars.index(ch) * factor
        factor = 2 if factor == 1 else 1
        total += (product // 36) + (product % 36)
    return prefix_14 + chars[(36 - (total % 36)) % 36]


def test_bank_statement_verifies_exact_running_balance() -> None:
    rows = [
        BankStatementRow(
            row_no=1,
            txn_date=date(2026, 4, 2),
            narration="UPI/ZOMATO MEDIA",
            debit=Decimal("1250.50"),
            balance=Decimal("98749.50"),
        ),
        BankStatementRow(
            row_no=2,
            txn_date=date(2026, 4, 5),
            narration="NEFT/ACME CLIENT",
            credit=Decimal("25000.00"),
            balance=Decimal("123749.50"),
        ),
    ]
    result = verify_bank_statement(opening_balance=Decimal("100000.00"), rows=rows)
    assert result.verified is True
    assert result.closing_balance == Decimal("123749.50")
    assert result.total_debits == Decimal("1250.50")
    assert result.total_credits == Decimal("25000.00")
    assert result.failures == ()


def test_bank_statement_catches_ocr_digit_error() -> None:
    rows = [
        BankStatementRow(
            row_no=1,
            txn_date=date(2026, 4, 2),
            narration="UPI/AWS CLOUD",
            debit=Decimal("1000.00"),
            balance=Decimal("9000.00"),
        ),
        BankStatementRow(
            row_no=2,
            txn_date=date(2026, 4, 3),
            narration="IMPS/VENDOR",
            debit=Decimal("500.00"),
            balance=Decimal("8499.00"),  # OCR misread 8500.00 as 8499.00
        ),
    ]
    result = verify_bank_statement(opening_balance=Decimal("10000.00"), rows=rows)
    assert result.verified is False
    assert len(result.failures) == 1
    assert result.failures[0].row_no == 2
    assert result.failures[0].expected_balance == Decimal("8500.00")
    assert result.failures[0].delta == Decimal("-1.00")


def test_bank_row_rejects_both_debit_and_credit() -> None:
    with pytest.raises(ValueError, match="both debit and credit"):
        BankStatementRow(
            row_no=1,
            txn_date=date(2026, 4, 1),
            narration="INVALID",
            debit=Decimal("10.00"),
            credit=Decimal("10.00"),
            balance=Decimal("100.00"),
        )


def test_gstin_checksum_and_invoice_math_gate() -> None:
    valid_gstin = _with_check_digit("27AAPFU0939F1Z")
    assert validate_gstin_checksum(valid_gstin) is True
    bad_gstin = valid_gstin[:-1] + ("0" if valid_gstin[-1] != "0" else "1")
    assert validate_gstin_checksum(bad_gstin) is False

    good_inv = ExtractedInvoiceMath(
        supplier_gstin=valid_gstin,
        invoice_number="INV-001",
        taxable_value=Decimal("1000.00"),
        cgst=Decimal("90.00"),
        sgst=Decimal("90.00"),
        total_amount=Decimal("1180.00"),
    )
    assert verify_invoice_math(good_inv).valid is True

    bad_inv = ExtractedInvoiceMath(
        supplier_gstin=bad_gstin,
        invoice_number="INV-002",
        taxable_value=Decimal("1000.00"),
        cgst=Decimal("90.00"),
        sgst=Decimal("80.00"),
        total_amount=Decimal("1250.00"),
    )
    check = verify_invoice_math(bad_inv)
    assert check.valid is False
    assert set(check.issues) == {
        "invalid_supplier_gstin_checksum",
        "cgst_sgst_mismatch",
        "invoice_total_mismatch",
    }
