from io import BytesIO

from docx import Document

from src.modules.knowledge.extraction import extract_knowledge_docx


def make_docx() -> bytes:
    document = Document()
    document.add_heading("Income Tax Act", level=1)
    document.add_paragraph("Section 80C provides deductions.")

    table = document.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Section"
    table.rows[0].cells[1].text = "Deduction"

    output = BytesIO()
    document.save(output)
    return output.getvalue()


def test_extract_docx_paragraphs_and_tables():
    result = extract_knowledge_docx("act.docx", make_docx())

    assert "Income Tax Act" in result.full_text
    assert "Section 80C provides deductions." in result.full_text
    assert "[Table 1]" in result.full_text
    assert "Section | Deduction" in result.full_text
    assert result.pages == ()


def test_reject_non_docx_filename():
    try:
        extract_knowledge_docx("act.pdf", b"content")
    except ValueError as exc:
        assert "DOCX" in str(exc)
    else:
        raise AssertionError("Expected ValueError")


def test_reject_empty_docx():
    try:
        extract_knowledge_docx("act.docx", b"")
    except ValueError as exc:
        assert "empty" in str(exc)
    else:
        raise AssertionError("Expected ValueError")