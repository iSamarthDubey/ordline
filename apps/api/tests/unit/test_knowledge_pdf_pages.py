from io import BytesIO

from reportlab.pdfgen import canvas

from src.modules.knowledge.extraction import extract_knowledge_pdf


def make_pdf() -> bytes:
    output = BytesIO()
    pdf = canvas.Canvas(output)
    pdf.drawString(72, 750, "Income Tax Act")
    pdf.showPage()
    pdf.drawString(72, 750, "Section 80C")
    pdf.showPage()
    pdf.save()
    return output.getvalue()


def test_real_pdf_page_extraction():
    result = extract_knowledge_pdf("test.pdf", make_pdf())

    assert len(result.pages) == 2
    assert result.pages[0].page_number == 1
    assert "Income Tax Act" in result.pages[0].text
    assert result.pages[1].page_number == 2
    assert "Section 80C" in result.pages[1].text
