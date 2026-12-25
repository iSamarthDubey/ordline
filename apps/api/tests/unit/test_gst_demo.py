"""Verify that the public demo documents reproduce the published workpaper."""

import csv
from decimal import Decimal
from io import BytesIO
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from openpyxl import load_workbook

from src.main import app
from src.modules.ingestion.parsers import (
    PdfPlumberExtractor,
    parse_and_verify_gst_invoice_text,
    parse_gstr2b_json,
)

DEMO = Path(__file__).resolve().parents[4] / "demo" / "gst-reconciliation"
GSTIN = "27ZZZCD0000Z1ZN"
PERIOD = "2026-04"
MONEY_FIELDS = ("taxable_value", "igst", "cgst", "sgst")
IMPORT_FIELDS = (
    "supplier_gstin", "recipient_gstin", "return_period", "invoice_number", *MONEY_FIELDS
)


def _read_register(filename: str) -> list[dict[str, str]]:
    with (DEMO / filename).open(encoding="utf-8", newline="") as source:
        return [{field: row[field] for field in IMPORT_FIELDS} for row in csv.DictReader(source)]


@pytest.mark.parametrize(
    ("register", "version", "counts", "books_tax"),
    [
        ("purchase-register.csv", "initial", (4, 1, 1, 1), "12960.00"),
        ("purchase-register-revised.csv", "revised", (5, 0, 1, 1), "13140.00"),
    ],
)
async def test_gst_demo_report_and_workbook(
    register: str, version: str, counts: tuple[int, ...], books_tax: str
) -> None:
    portal = parse_gstr2b_json((DEMO / "gstr-2b.json").read_text(encoding="utf-8"))
    assert all(
        (invoice.recipient_gstin, invoice.return_period) == (GSTIN, PERIOD) for invoice in portal
    )
    request = {
        "recipient_gstin": GSTIN,
        "return_period": PERIOD,
        "purchase_register": _read_register(register),
        "gstr2b_entries": [invoice.model_dump(mode="json") for invoice in portal],
        "tolerance": "1.00",
    }
    from src.modules.auth.dependencies import require_org_access

    app.dependency_overrides[require_org_access] = lambda: None
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post("/api/v1/reconcile/gstr2b", json=request)
            workbook_response = await client.post(
                "/api/v1/reconcile/gstr2b/workbook", json=request
            )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200, response.text
    assert workbook_response.status_code == 200
    report = response.json()
    count_fields = (
        "matched_count", "mismatch_count", "missing_in_2b_count", "missing_in_books_count"
    )
    assert tuple(report[field] for field in count_fields) == counts
    assert Decimal(report["total_books_tax"]) == Decimal(books_tax)
    assert Decimal(report["total_statement_tax"]) == Decimal("13320.00")

    with (DEMO / "expected-workpaper.csv").open(encoding="utf-8", newline="") as source:
        expected = {
            (row["supplier_gstin"], row["invoice_number"]): (
                row[f"{version}_status"],
                Decimal(row[f"{version}_books_tax"]),
                Decimal(row["statement_tax"]),
            )
            for row in csv.DictReader(source)
        }
    assert {
        (row["supplier_gstin"], row["invoice_number"]): (
            row["status"],
            Decimal(row["books_tax"]),
            Decimal(row["gstr2b_tax"]),
        )
        for row in report["findings"]
    } == expected

    workbook = load_workbook(BytesIO(workbook_response.content), read_only=True)
    try:
        summary = dict(workbook["GSTR-2B Summary"].values)
        assert summary["Basis Digest"] == report["basis_digest"]
        assert {
            (gstin, number): (status, Decimal(str(books)), Decimal(str(statement)))
            for gstin, number, status, books, statement, *_ in workbook["Invoice Findings"].values
            if gstin != "Supplier GSTIN"
        } == expected
    finally:
        workbook.close()


def test_gst_demo_supplier_invoice_supports_books_correction() -> None:
    raw = (DEMO / "MP-452.pdf").read_bytes()
    invoice = parse_and_verify_gst_invoice_text(
        PdfPlumberExtractor().extract_text(raw),
        recipient_gstin=GSTIN,
        return_period=PERIOD,
    )
    original, corrected = (
        next(
            row for row in _read_register(filename)
            if row["invoice_number"] == invoice.invoice_number
        )
        for filename in ("purchase-register.csv", "purchase-register-revised.csv")
    )
    assert invoice.supplier_gstin == corrected["supplier_gstin"]
    assert all(getattr(invoice, field) == Decimal(corrected[field]) for field in MONEY_FIELDS)
    assert invoice.cgst - Decimal(original["cgst"]) == Decimal("90.00")
    assert invoice.sgst - Decimal(original["sgst"]) == Decimal("90.00")
