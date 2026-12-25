"""Unit tests for deterministic bank CSV, GST invoice parsers, and PII masking."""

from decimal import Decimal

import pytest

from src.modules.ingestion.engine import verify_bank_statement
from src.modules.ingestion.parsers import (
    mask_sensitive_identifiers,
    parse_and_verify_gst_invoice_text,
    parse_bank_statement_csv,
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


def test_mask_sensitive_identifiers_redacts_pan_aadhaar_and_account() -> None:
    text = "Paid PAN ABCDE1234F A/C 123456789012 Aadhaar 1234 5678 9012"
    masked = mask_sensitive_identifiers(text)
    assert "ABCDE1234F" not in masked
    assert "123456789012" not in masked
    assert "1234 5678 9012" not in masked
    assert "XXXXX1234F" in masked
    assert "XXXXXX9012" in masked
    assert "XXXX-XXXX-9012" in masked


def test_parse_bank_statement_csv_and_verify_balance() -> None:
    csv_text = (
        "tx_date,reference,narration,debit,credit,balance\n"
        "2026-04-02,UPI-101,UPI/ZOMATO MEDIA,1200.00,,8800.00\n"
        "2026-04-03,NEFT-202,NEFT/ACME CORP,,5000.00,13800.00\n"
    )
    rows = parse_bank_statement_csv(csv_text)
    assert len(rows) == 2
    check = verify_bank_statement(opening_balance=Decimal("10000.00"), rows=rows)
    assert check.verified is True
    assert check.closing_balance == Decimal("13800.00")


def test_parse_and_verify_gst_invoice_text_enforces_math_and_gstin() -> None:
    supplier = _with_check_digit("27AAPFU0939F1Z")
    recipient = _with_check_digit("27AAACT2727Q1Z")
    good_text = (
        f"Supplier GSTIN: {supplier}\n"
        "Invoice No: INV-2026-09\n"
        "Taxable Value: Rs. 10,000.00\n"
        "CGST: Rs. 900.00\n"
        "SGST: Rs. 900.00\n"
        "Invoice Total: Rs. 11,800.00\n"
    )
    inv = parse_and_verify_gst_invoice_text(
        good_text, recipient_gstin=recipient, return_period="2026-04"
    )
    assert inv.total_tax == Decimal("1800.00")

    bad_total = good_text.replace("11,800.00", "12,500.00")
    with pytest.raises(ValueError, match="invoice_total_mismatch"):
        parse_and_verify_gst_invoice_text(
            bad_total, recipient_gstin=recipient, return_period="2026-04"
        )


def test_extract_pdf_image_ocr_fallback_and_masking() -> None:
    import io

    from fastapi.testclient import TestClient
    from PIL import Image

    from src.core.ai_client import get_ai_client
    from src.main import app
    from src.modules.ingestion.parsers import is_image_upload, render_document_to_data_uris

    assert is_image_upload("bill.jpg", "image/jpeg") is True
    assert is_image_upload("stmt.pdf", "application/pdf") is False

    img_buf = io.BytesIO()
    Image.new("RGB", (32, 32), color="white").save(img_buf, format="PNG")
    uris = render_document_to_data_uris(
        img_buf.getvalue(), filename="bill.png", content_type="image/png"
    )
    assert len(uris) == 1
    assert uris[0].startswith("data:image/png;base64,")

    class _StubAiClient:
        async def ocr_images(self, *, images: list[str], document_hint: str = "invoice") -> str:
            assert len(images) == 1
            assert document_hint == "invoice"
            return "PAN ABCDE1234F Invoice INV-77 Total 1180.00"

    from src.modules.auth.dependencies import require_org_access

    app.dependency_overrides[get_ai_client] = lambda: _StubAiClient()
    app.dependency_overrides[require_org_access] = lambda: None
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/v1/ingestion/extract-pdf",
            files={"file": ("bill.png", img_buf.getvalue(), "image/png")},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["filename"] == "bill.png"
        assert "ABCDE1234F" not in data["masked_text"]
        assert "INV-77" in data["masked_text"]
    finally:
        app.dependency_overrides.clear()
