from io import BytesIO

from odf.opendocument import OpenDocumentText
from odf.table import Table, TableCell, TableRow
from odf.text import H, P

from src.modules.knowledge.extraction import extract_knowledge_odt


def make_odt() -> bytes:
    document = OpenDocumentText()

    document.text.addElement(H(outlinelevel=1, text="Income Tax Act"))
    document.text.addElement(P(text="Section 80C deductions"))

    table = Table(name="TaxTable")

    row = TableRow()
    for value in ("Section", "Deduction"):
        cell = TableCell()
        cell.addElement(P(text=value))
        row.addElement(cell)
    table.addElement(row)

    document.text.addElement(table)

    output = BytesIO()
    document.save(output)
    return output.getvalue()


def test_extract_odt_headings_paragraphs_and_tables():
    result = extract_knowledge_odt("tax.odt", make_odt())

    assert "Income Tax Act" in result.full_text
    assert "Section 80C deductions" in result.full_text
    assert "[Table 1]" in result.full_text
    assert "Section | Deduction" in result.full_text
    assert result.pages == ()


def test_reject_non_odt_filename():
    try:
        extract_knowledge_odt("tax.pdf", b"content")
    except ValueError as exc:
        assert "ODT" in str(exc)
    else:
        raise AssertionError("Expected ValueError")


def test_reject_empty_odt():
    try:
        extract_knowledge_odt("tax.odt", b"")
    except ValueError as exc:
        assert "empty" in str(exc)
    else:
        raise AssertionError("Expected ValueError")