from io import BytesIO

import pytest
from openpyxl import Workbook

from src.modules.knowledge.extraction import (
    MAX_XLSX_ROWS_PER_SHEET,
    extract_knowledge_xlsx,
)


def make_xlsx() -> bytes:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Tax Rates"
    sheet.append(["Category", "Rate"])
    sheet.append(["GST", "18%"])
    sheet.append(["Income Tax", "=10+5"])

    output = BytesIO()
    workbook.save(output)
    workbook.close()
    return output.getvalue()


def test_extract_xlsx_preserves_worksheet_and_values():
    result = extract_knowledge_xlsx("tax.xlsx", make_xlsx())

    assert "[Worksheet: Tax Rates]" in result.full_text
    assert "Category | Rate" in result.full_text
    assert "GST | 18%" in result.full_text
    assert "Income Tax | =10+5" in result.full_text
    assert result.pages == ()


def test_reject_non_xlsx_filename():
    try:
        extract_knowledge_xlsx("tax.pdf", b"content")
    except ValueError as exc:
        assert "XLSX" in str(exc)
    else:
        raise AssertionError("Expected ValueError")


def test_reject_empty_xlsx():
    try:
        extract_knowledge_xlsx("tax.xlsx", b"")
    except ValueError as exc:
        assert "empty" in str(exc)
    else:
        raise AssertionError("Expected ValueError")

def test_reject_xlsx_exceeding_row_limit():
    workbook = Workbook()
    worksheet = workbook.active
    worksheet.cell(row=MAX_XLSX_ROWS_PER_SHEET + 1, column=1, value="Overflow")

    output = BytesIO()
    workbook.save(output)

    with pytest.raises(ValueError, match="row limit"):
        extract_knowledge_xlsx("large.xlsx", output.getvalue())


def test_reject_invalid_xlsx_archive():
    with pytest.raises(ValueError, match="Invalid XLSX archive"):
        extract_knowledge_xlsx("broken.xlsx", b"not a zip archive")