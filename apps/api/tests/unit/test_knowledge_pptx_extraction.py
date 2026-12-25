from io import BytesIO

from pptx import Presentation
from pptx.util import Inches

from src.modules.knowledge.extraction import extract_knowledge_pptx


def make_pptx() -> bytes:
    presentation = Presentation()

    slide = presentation.slides.add_slide(presentation.slide_layouts[5])
    slide.shapes.title.text = "Income Tax Act"

    textbox = slide.shapes.add_textbox(
        Inches(1), Inches(2), Inches(5), Inches(1)
    )
    textbox.text_frame.text = "Section 80C deductions"

    table_shape = slide.shapes.add_table(
        2, 2, Inches(1), Inches(4), Inches(5), Inches(1)
    )
    table = table_shape.table
    table.cell(0, 0).text = "Section"
    table.cell(0, 1).text = "Deduction"
    table.cell(1, 0).text = "80C"
    table.cell(1, 1).text = "150000"

    output = BytesIO()
    presentation.save(output)
    return output.getvalue()


def test_extract_pptx_slides_text_and_tables():
    result = extract_knowledge_pptx("tax.pptx", make_pptx())

    assert "[Slide 1]" in result.full_text
    assert "Income Tax Act" in result.full_text
    assert "Section 80C deductions" in result.full_text
    assert "Section | Deduction" in result.full_text
    assert "80C | 150000" in result.full_text
    assert result.pages == ()


def test_reject_non_pptx_filename():
    try:
        extract_knowledge_pptx("tax.pdf", b"content")
    except ValueError as exc:
        assert "PPTX" in str(exc)
    else:
        raise AssertionError("Expected ValueError")


def test_reject_empty_pptx():
    try:
        extract_knowledge_pptx("tax.pptx", b"")
    except ValueError as exc:
        assert "empty" in str(exc)
    else:
        raise AssertionError("Expected ValueError")