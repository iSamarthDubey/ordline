"""Unit tests for GSTR-2B JSON parser, PdfPlumberExtractor, TDS 26Q, and Excel exports."""

import io
import json
import sys
from decimal import Decimal
from types import ModuleType

import pytest
from openpyxl import load_workbook

from src.modules.ingestion.parsers import (
    PdfExtractionError,
    PdfPlumberExtractor,
    parse_gstr2b_json,
)
from src.modules.reconcile.engine import (
    BankTxnForRecon,
    BookPaymentRecord,
    GSTInvoiceRecord,
    reconcile_bank_vs_books,
    reconcile_gstr2b,
)
from src.modules.reconcile.exporters import build_brs_workbook, build_gstr2b_workbook
from src.modules.reconcile.tds_26q import VendorPaymentForTDS, build_tds_26q_summary


def test_parse_gstr2b_json_items_and_invoice_level_feeds_recon() -> None:
    payload = {
        "data": {
            "gstin": "27AABCU9603R1ZM",
            "rtnprd": "042026",
            "docdata": {
                "b2b": [
                    {
                        "ctin": "29ABCDE1234F1Z5",
                        "inv": [
                            {
                                "inum": "INV-001",
                                "items": [
                                    {"txval": 10000, "igst": 0, "cgst": 900, "sgst": 900},
                                    {"txval": 5000, "igst": 0, "cgst": 450, "sgst": 450},
                                ],
                            },
                            {
                                "inum": "INV-002",
                                "txval": "20000.00",
                                "igst": "3600.00",
                                "cgst": 0,
                                "sgst": 0,
                            },
                        ],
                    }
                ]
            },
        }
    }

    parsed = parse_gstr2b_json(json.dumps(payload))
    assert len(parsed) == 2
    assert parsed[0].return_period == "2026-04"
    assert parsed[0].taxable_value == Decimal("15000.00")
    assert parsed[0].total_tax == Decimal("2700.00")
    assert parsed[1].igst == Decimal("3600.00")

    books = [
        GSTInvoiceRecord(
            supplier_gstin="29ABCDE1234F1Z5",
            recipient_gstin="27AABCU9603R1ZM",
            return_period="2026-04",
            invoice_number="INV-001",
            taxable_value=Decimal("15000.00"),
            cgst=Decimal("1350.00"),
            sgst=Decimal("1350.00"),
        )
    ]
    report = reconcile_gstr2b(
        return_period="2026-04",
        recipient_gstin="27AABCU9603R1ZM",
        purchase_register=books,
        gstr2b_entries=parsed,
    )
    assert report.matched_count == 1
    assert report.missing_in_books_count == 1


def test_pdf_plumber_extractor_empty_and_password_flow(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    extractor = PdfPlumberExtractor()
    with pytest.raises(PdfExtractionError, match="empty"):
        extractor.extract_text(b"")

    captured_passwords: list[str] = []

    class _FakePage:
        def __init__(self, text: str) -> None:
            self._text = text

        def extract_text(self) -> str:
            return self._text

    class _FakePDF:
        def __init__(self, text: str) -> None:
            self.pages = [_FakePage(text)]

        def __enter__(self) -> "_FakePDF":
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    fake_mod = ModuleType("pdfplumber")

    def _fake_open(_buf: io.BytesIO, password: str = "") -> _FakePDF:
        captured_passwords.append(password)
        return _FakePDF("01/04/2026 NEFT-AWS 11800.00" if password == "PASS123" else "   ")

    fake_mod.open = _fake_open  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "pdfplumber", fake_mod)

    text = extractor.extract_text(b"%PDF-1.4 fake", password="PASS123")
    assert "NEFT-AWS" in text
    assert captured_passwords == ["PASS123"]

    with pytest.raises(PdfExtractionError, match="no selectable text"):
        extractor.extract_text(b"%PDF-1.4 scanned", password="OTHER")


def test_tds_26q_summary_standard_no_pan_206aa_and_288b_rounding() -> None:
    payments = [
        VendorPaymentForTDS(
            vendor_name="Acme Consultants",
            vendor_pan="ABCDE1234F",
            section="194J_PROF",
            gross_amount=Decimal("25004.00"),  # 10% = 2500.40 -> Sec 288B rounds to 2500
            tds_already_deducted=Decimal("2500.00"),
        ),
        VendorPaymentForTDS(
            vendor_name="Unregistered Contractor",
            vendor_pan=None,
            section="194C_IND",  # normal 1%, but missing PAN -> 20% Sec 206AA = 2000
            gross_amount=Decimal("10000.00"),
            tds_already_deducted=Decimal("100.00"),
        ),
    ]
    summary = build_tds_26q_summary(
        financial_year="2026-27",
        quarter="Q1",
        deductor_tan="MUMX12345A",
        payments=payments,
    )
    assert summary.deductee_count == 2
    assert summary.total_expected_tds == Decimal("4500")
    assert summary.total_deducted_tds == Decimal("2600.00")
    assert summary.total_shortfall == Decimal("1900.00")
    no_pan_line = next(line for line in summary.lines if line.vendor_pan_masked == "NO_PAN_206AA")
    assert no_pan_line.applicable_rate == Decimal("0.20")
    assert no_pan_line.short_deduction == Decimal("1900.00")


def test_excel_workbooks_for_gstr2b_and_brs() -> None:
    books = [
        GSTInvoiceRecord(
            supplier_gstin="29ABCDE1234F1Z5",
            recipient_gstin="27AABCU9603R1ZM",
            return_period="2026-04",
            invoice_number="INV-10",
            taxable_value=Decimal("1000.00"),
            igst=Decimal("180.00"),
        )
    ]
    g2b = [
        GSTInvoiceRecord(
            supplier_gstin="29ABCDE1234F1Z5",
            recipient_gstin="27AABCU9603R1ZM",
            return_period="2026-04",
            invoice_number="INV-10",
            taxable_value=Decimal("1000.00"),
            igst=Decimal("150.00"),
        )
    ]
    gst_report = reconcile_gstr2b(
        return_period="2026-04",
        recipient_gstin="27AABCU9603R1ZM",
        purchase_register=books,
        gstr2b_entries=g2b,
    )
    gst_xlsx = build_gstr2b_workbook(gst_report)
    wb_gst = load_workbook(io.BytesIO(gst_xlsx))
    assert wb_gst.sheetnames == ["GSTR-2B Summary", "Invoice Findings"]
    assert wb_gst["Invoice Findings"]["B2"].value == "INV-10"
    assert wb_gst["Invoice Findings"]["C2"].value == "amount_mismatch"

    brs_report = reconcile_bank_vs_books(
        account_masked="XXXXXX1234",
        period_label="Apr 2026",
        bank_lines=[BankTxnForRecon(reference="UTR-999", debit=Decimal("5000.00"))],
        ledger_payments=[
            BookPaymentRecord(
                reference="UTR-999", party_name="Vendor X", amount=Decimal("5000.00")
            )
        ],
    )
    brs_xlsx = build_brs_workbook(brs_report)
    wb_brs = load_workbook(io.BytesIO(brs_xlsx))
    assert wb_brs.sheetnames == ["BRS Findings"]
    assert wb_brs["BRS Findings"]["A2"].value == "UTR-999"
    assert wb_brs["BRS Findings"]["B2"].value == "matched"
