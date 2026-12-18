"""Deterministic document parsers (CSV bank statements, GST invoice text) + PII masking."""

import base64
import csv
import io
import json
import re
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any, Protocol

from src.modules.ingestion.engine import (
    BankStatementRow,
    ExtractedInvoiceMath,
    verify_invoice_math,
)
from src.modules.reconcile.engine import GSTInvoiceRecord

_PAN_PATTERN = re.compile(r"\b([A-Z]{5})([0-9]{4})([A-Z])\b")
_AADHAAR_PATTERN = re.compile(r"\b([0-9]{4})[\s-]?([0-9]{4})[\s-]?([0-9]{4})\b")
_ACCOUNT_PATTERN = re.compile(r"\b([0-9]{6,14})([0-9]{4})\b")
_MAX_BANK_ROWS = 10_000


class PdfExtractionError(RuntimeError):
    """Raised when a PDF cannot be decrypted or read deterministically."""


class PdfTextExtractor(Protocol):
    """Port for extracting plain text from PDF bytes (with optional password)."""

    def extract_text(self, pdf_bytes: bytes, *, password: str | None = None) -> str: ...


class PdfPlumberExtractor:
    """Default local PDF text extractor supporting password-protected bank PDFs."""

    def extract_pages(self, pdf_bytes: bytes, *, password: str | None = None) -> tuple[str, ...]:
        """Extract raw per-page text, preserving empty pages for page-number mapping."""
        if not pdf_bytes:
            raise PdfExtractionError("Uploaded PDF file is empty.")
        try:
            import pdfplumber
        except ImportError as err:
            raise PdfExtractionError("pdfplumber is required for PDF extraction.") from err
        try:
            with pdfplumber.open(io.BytesIO(pdf_bytes), password=password or "") as pdf:
                return tuple(page.extract_text() or "" for page in pdf.pages)
        except Exception as exc:
            raise PdfExtractionError(
                f"Unable to read PDF ({type(exc).__name__}); verify file or password."
            ) from exc

    def extract_text(self, pdf_bytes: bytes, *, password: str | None = None) -> str:
        if not pdf_bytes:
            raise PdfExtractionError("Uploaded PDF file is empty.")
        try:
            import pdfplumber
        except ImportError as err:
            raise PdfExtractionError("pdfplumber is required for PDF extraction.") from err
        try:
            with pdfplumber.open(io.BytesIO(pdf_bytes), password=password or "") as pdf:
                pages = [page.extract_text() or "" for page in pdf.pages]
        except Exception as exc:
            raise PdfExtractionError(
                f"Unable to read PDF ({type(exc).__name__}); verify file or password."
            ) from exc
        combined = "\n".join(part for part in pages if part.strip()).strip()
        if not combined:
            raise PdfExtractionError("PDF contains no selectable text; Vision OCR fallback needed.")
        return combined


def is_image_upload(filename: str, content_type: str | None) -> bool:
    """Return True when the uploaded file is an image rather than a PDF."""
    ctype = (content_type or "").lower()
    if ctype.startswith("image/"):
        return True
    return filename.lower().endswith((".png", ".jpg", ".jpeg", ".webp"))


def render_document_to_data_uris(
    file_bytes: bytes,
    *,
    filename: str,
    content_type: str | None,
    max_pages: int = 5,
) -> list[str]:
    """Render an uploaded image or scanned PDF (first N pages) into PNG base64 data URIs."""
    if not file_bytes:
        raise PdfExtractionError("Uploaded file is empty.")
    try:
        from PIL import Image
    except ImportError as err:
        raise PdfExtractionError("Pillow is required for image rendering.") from err

    if is_image_upload(filename, content_type):
        try:
            with Image.open(io.BytesIO(file_bytes)) as img:
                rgb = img.convert("RGB")
                rgb.thumbnail((1600, 1600))
                buf = io.BytesIO()
                rgb.save(buf, format="PNG")
        except Exception as exc:
            raise PdfExtractionError(f"Invalid image upload ({type(exc).__name__}).") from exc
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return [f"data:image/png;base64,{b64}"]

    try:
        import pypdfium2 as pdfium
    except ImportError as err:
        raise PdfExtractionError("pypdfium2 is required to render scanned PDFs.") from err

    try:
        doc = pdfium.PdfDocument(file_bytes)
        uris: list[str] = []
        for idx in range(min(len(doc), max_pages)):
            page = doc[idx]
            bitmap = page.render(scale=2.0)
            pil_img = bitmap.to_pil()
            pil_img.thumbnail((1600, 1600))
            buf = io.BytesIO()
            pil_img.save(buf, format="PNG")
            b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            uris.append(f"data:image/png;base64,{b64}")
    except Exception as exc:
        raise PdfExtractionError(
            f"Unable to render scanned PDF ({type(exc).__name__})."
        ) from exc

    if not uris:
        raise PdfExtractionError("Uploaded PDF has 0 pages.")
    return uris


def mask_sensitive_identifiers(text: str) -> str:
    """Mask PAN, Aadhaar, and long bank account numbers before external LLM calls."""
    masked = _PAN_PATTERN.sub(r"XXXXX\2\3", text)
    masked = _ACCOUNT_PATTERN.sub(r"XXXXXX\2", masked)
    masked = _AADHAAR_PATTERN.sub(r"XXXX-XXXX-\3", masked)
    return masked


def clean_decimal(raw: str) -> Decimal:
    """Parse INR-formatted numbers into exact Decimal."""
    normalized = raw.replace(",", "").replace("₹", "").replace("Rs.", "").strip()
    try:
        return Decimal(normalized)
    except InvalidOperation:
        raise ValueError(f"Enter a valid decimal amount (got {raw!r}).") from None


def parse_bank_statement_csv(csv_text: str) -> tuple[BankStatementRow, ...]:
    """Parse bank statement CSV rows into verified BankStatementRow models.

    Requires headers: tx_date (ISO YYYY-MM-DD), narration, debit, credit, balance.
    Optional header: reference.
    """
    cleaned = csv_text.lstrip("\ufeff \t\r\n")
    reader = csv.reader(io.StringIO(cleaned, newline=""), strict=True)
    headers = [h.strip().lower() for h in next(reader, ())]
    required = {"tx_date", "narration", "balance"}
    if not required.issubset(headers) or len(headers) != len(set(headers)):
        raise ValueError(
            "Bank CSV requires unique headers including tx_date, narration, and balance."
        )
    if "debit" not in headers and "credit" not in headers:
        raise ValueError("Bank CSV requires debit and/or credit columns.")

    rows: list[BankStatementRow] = []
    for idx, raw_row in enumerate(reader, start=1):
        if not raw_row:
            continue
        if len(rows) >= _MAX_BANK_ROWS or len(raw_row) != len(headers):
            raise ValueError("Check bank CSV row count and column alignment.")
        values = dict(zip(headers, (c.strip() for c in raw_row), strict=True))
        rows.append(
            BankStatementRow(
                row_no=idx,
                txn_date=date.fromisoformat(values["tx_date"]),
                narration=values["narration"],
                reference=values.get("reference") or None,
                debit=clean_decimal(values["debit"]) if values.get("debit") else Decimal("0.00"),
                credit=clean_decimal(values["credit"]) if values.get("credit") else Decimal("0.00"),
                balance=clean_decimal(values["balance"]),
            )
        )
    if not rows:
        raise ValueError("Bank statement CSV contains no transaction rows.")
    return tuple(rows)


def _find_text(text: str, pattern: str, label: str) -> str:
    match = re.search(pattern, text, flags=re.IGNORECASE | re.MULTILINE)
    if not match:
        raise ValueError(f"Required text field '{label}' not found.")
    return match.group(1).strip()


def _amount_if_present(text: str, pattern: str) -> Decimal | None:
    match = re.search(pattern, text, flags=re.IGNORECASE | re.MULTILINE)
    return clean_decimal(match.group(1)) if match else None


def parse_and_verify_gst_invoice_text(
    text: str,
    *,
    recipient_gstin: str,
    return_period: str,
    round_off_tolerance: Decimal = Decimal("1.00"),
) -> GSTInvoiceRecord:
    """Parse normalized vendor GST invoice text and enforce GSTIN + tax math gate."""
    supplier_gstin = _find_text(
        text,
        r"Supplier\s+GSTIN\s*[:\-]\s*([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z])",
        "supplier_gstin",
    ).upper()
    invoice_number = _find_text(
        text, r"Invoice\s*(?:No\.?|Number)\s*[:\-]\s*([^\r\n]+)", "invoice_number"
    )
    taxable_value = _amount_if_present(
        text, r"Taxable\s+Value\s*[:\-]\s*(?:₹|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)"
    )
    if taxable_value is None:
        raise ValueError("Required amount field 'taxable_value' not found.")
    igst = _amount_if_present(
        text, r"IGST\s*[:\-]\s*(?:₹|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)"
    ) or Decimal("0.00")
    cgst = _amount_if_present(
        text, r"CGST\s*[:\-]\s*(?:₹|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)"
    ) or Decimal("0.00")
    sgst = _amount_if_present(
        text, r"SGST\s*[:\-]\s*(?:₹|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)"
    ) or Decimal("0.00")
    stated_total = _amount_if_present(
        text, r"(?:Invoice\s+)?Total\s*[:\-]\s*(?:₹|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)"
    )
    if stated_total is None:
        stated_total = (taxable_value + igst + cgst + sgst).quantize(Decimal("0.01"))

    check = verify_invoice_math(
        ExtractedInvoiceMath(
            supplier_gstin=supplier_gstin,
            invoice_number=invoice_number,
            taxable_value=taxable_value,
            igst=igst,
            cgst=cgst,
            sgst=sgst,
            total_amount=stated_total,
        ),
        round_off_tolerance=round_off_tolerance,
    )
    if not check.valid:
        raise ValueError(f"Invoice math/GSTIN validation failed: {', '.join(check.issues)}")

    return GSTInvoiceRecord(
        supplier_gstin=supplier_gstin,
        recipient_gstin=recipient_gstin.strip().upper(),
        return_period=return_period,
        invoice_number=invoice_number,
        taxable_value=taxable_value,
        igst=igst,
        cgst=cgst,
        sgst=sgst,
    )


def _dec(val: Any) -> Decimal:
    if val is None or val == "":
        return Decimal("0.00")
    return Decimal(str(val)).quantize(Decimal("0.01"))


def parse_gstr2b_json(
    raw_json: str | dict[str, Any],
    *,
    recipient_gstin: str | None = None,
    return_period: str | None = None,
) -> tuple[GSTInvoiceRecord, ...]:
    """Parse official GST Portal GSTR-2B JSON (data.docdata.b2b) into GSTInvoiceRecord rows."""
    try:
        payload = json.loads(raw_json) if isinstance(raw_json, str) else raw_json
    except json.JSONDecodeError as err:
        raise ValueError("Invalid GSTR-2B JSON payload.") from err
    if not isinstance(payload, dict):
        raise ValueError("GSTR-2B JSON root must be an object.")

    data = payload.get("data", payload)
    gstin = (recipient_gstin or str(data.get("gstin", ""))).strip().upper()
    if not gstin:
        raise ValueError("Recipient GSTIN missing in GSTR-2B payload.")

    raw_rtnprd = str(data.get("rtnprd", "")).strip()
    if return_period:
        period = return_period
    elif len(raw_rtnprd) == 6 and raw_rtnprd.isdigit():
        # GST portal uses MMYYYY (e.g., "042026") -> convert to "2026-04"
        period = f"{raw_rtnprd[2:]}-{raw_rtnprd[:2]}"
    else:
        raise ValueError("Return period missing or invalid in GSTR-2B JSON.")

    b2b_suppliers = data.get("docdata", {}).get("b2b", [])
    if not isinstance(b2b_suppliers, list):
        raise ValueError("GSTR-2B docdata.b2b must be a list.")

    records: list[GSTInvoiceRecord] = []
    for supplier in b2b_suppliers:
        supplier_gstin = str(supplier.get("ctin", "")).strip().upper()
        for inv in supplier.get("inv", []):
            inv_num = str(inv.get("inum", "")).strip()
            if not inv_num:
                continue
            if "items" in inv and isinstance(inv["items"], list) and inv["items"]:
                taxable = sum((_dec(it.get("txval")) for it in inv["items"]), Decimal("0.00"))
                igst = sum((_dec(it.get("igst")) for it in inv["items"]), Decimal("0.00"))
                cgst = sum((_dec(it.get("cgst")) for it in inv["items"]), Decimal("0.00"))
                sgst = sum((_dec(it.get("sgst")) for it in inv["items"]), Decimal("0.00"))
            else:
                taxable = _dec(inv.get("txval"))
                igst = _dec(inv.get("igst"))
                cgst = _dec(inv.get("cgst"))
                sgst = _dec(inv.get("sgst"))

            records.append(
                GSTInvoiceRecord(
                    supplier_gstin=supplier_gstin,
                    recipient_gstin=gstin,
                    return_period=period,
                    invoice_number=inv_num,
                    taxable_value=taxable,
                    igst=igst,
                    cgst=cgst,
                    sgst=sgst,
                )
            )
    if not records:
        raise ValueError("No B2B invoices found in GSTR-2B JSON.")
    return tuple(records)
