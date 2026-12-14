"""Multi-tab CA review Excel (.xlsx) exporter for GSTR-2B and BRS reports."""

import io

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.worksheet.worksheet import Worksheet

from src.modules.reconcile.engine import (
    BankReconciliationReport,
    BankTxMatchStatus,
    GSTFindingStatus,
    GSTReconciliationReport,
)

_HEADER_FILL = PatternFill(start_color="1F2937", end_color="1F2937", fill_type="solid")
_HEADER_FONT = Font(color="FFFFFF", bold=True)
_MISMATCH_FILL = PatternFill(start_color="FEE2E2", end_color="FEE2E2", fill_type="solid")
_MISSING_FILL = PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid")
_CURRENCY_FORMAT = "#,##0.00"


def _style_header(ws: Worksheet) -> None:
    ws.freeze_panes = "A2"
    for cell in ws[1]:
        cell.fill = _HEADER_FILL
        cell.font = _HEADER_FONT


def _autosize(ws: Worksheet) -> None:
    for column in ws.columns:
        letter = column[0].column_letter
        width = max((len(str(cell.value or "")) for cell in column), default=10)
        ws.column_dimensions[letter].width = min(max(width + 3, 12), 48)


def build_gstr2b_workbook(report: GSTReconciliationReport) -> bytes:
    """Export a color-coded GSTR-2B vs Purchase Register CA review Excel workbook."""
    wb = Workbook()
    summary = wb.active
    assert summary is not None
    summary.title = "GSTR-2B Summary"
    summary.append(["Metric", "Value"])
    _style_header(summary)
    summary.append(["Recipient GSTIN", report.recipient_gstin])
    summary.append(["Return Period", report.return_period])
    summary.append(["Matched Invoices", report.matched_count])
    summary.append(["Amount Mismatches", report.mismatch_count])
    summary.append(["Missing in GSTR-2B (ITC Risk)", report.missing_in_2b_count])
    summary.append(["Missing in Books", report.missing_in_books_count])
    summary.append(["Total Books ITC (INR)", report.total_books_tax])
    summary.cell(row=summary.max_row, column=2).number_format = _CURRENCY_FORMAT
    summary.append(["Total GSTR-2B ITC (INR)", report.total_statement_tax])
    summary.cell(row=summary.max_row, column=2).number_format = _CURRENCY_FORMAT
    summary.append(["Basis Digest", report.basis_digest])
    _autosize(summary)

    details = wb.create_sheet("Invoice Findings")
    details.append(
        ["Supplier GSTIN", "Invoice No", "Status", "Books Tax", "GSTR-2B Tax", "Delta", "Detail"]
    )
    _style_header(details)
    for finding in report.findings:
        details.append(
            [
                finding.supplier_gstin,
                finding.invoice_number,
                finding.status.value,
                finding.books_tax,
                finding.gstr2b_tax,
                finding.tax_delta,
                finding.detail,
            ]
        )
        row_idx = details.max_row
        for col in (4, 5, 6):
            details.cell(row=row_idx, column=col).number_format = _CURRENCY_FORMAT
        if finding.status == GSTFindingStatus.AMOUNT_MISMATCH:
            for cell in details[row_idx]:
                cell.fill = _MISMATCH_FILL
        elif finding.status in {GSTFindingStatus.MISSING_IN_2B, GSTFindingStatus.MISSING_IN_BOOKS}:
            for cell in details[row_idx]:
                cell.fill = _MISSING_FILL
    _autosize(details)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def build_brs_workbook(report: BankReconciliationReport) -> bytes:
    """Export a color-coded Bank Reconciliation Statement (BRS) Excel workbook."""
    wb = Workbook()
    ws = wb.active
    assert ws is not None
    ws.title = "BRS Findings"
    ws.append(["Reference", "Status", "Bank Amount", "Books Amount", "Delta", "Detail"])
    _style_header(ws)
    for finding in report.findings:
        ws.append(
            [
                finding.reference,
                finding.status.value,
                finding.bank_amount,
                finding.ledger_amount,
                finding.delta,
                finding.detail,
            ]
        )
        row_idx = ws.max_row
        for col in (3, 4, 5):
            ws.cell(row=row_idx, column=col).number_format = _CURRENCY_FORMAT
        if finding.status == BankTxMatchStatus.AMOUNT_MISMATCH:
            for cell in ws[row_idx]:
                cell.fill = _MISMATCH_FILL
        elif finding.status in {
            BankTxMatchStatus.UNMATCHED_BANK,
            BankTxMatchStatus.UNMATCHED_LEDGER,
        }:
            for cell in ws[row_idx]:
                cell.fill = _MISSING_FILL
    _autosize(ws)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
