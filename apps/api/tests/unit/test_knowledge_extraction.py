from unittest.mock import patch

import pytest

from src.modules.ingestion.parsers import PdfExtractionError
from src.modules.knowledge.extraction import extract_knowledge_pdf


def test_extract_pdf_preserves_page_numbers():
    with patch(
        "src.modules.knowledge.extraction.PdfPlumberExtractor.extract_pages",
        return_value=("Income Tax Act", "Section 80C", "Section 80D"),
    ):
        result = extract_knowledge_pdf("act.pdf", b"%PDF-test")

    assert len(result.pages) == 3
    assert result.pages[0].page_number == 1
    assert result.pages[1].page_number == 2
    assert result.pages[2].page_number == 3
    assert result.full_text == (
        "Income Tax Act\n\nSection 80C\n\nSection 80D"
    )


def test_extract_pdf_skips_empty_pages_without_renumbering():
    with patch(
        "src.modules.knowledge.extraction.PdfPlumberExtractor.extract_pages",
        return_value=("Page one", "", "Page three"),
    ):
        result = extract_knowledge_pdf("act.pdf", b"%PDF-test")

    assert [page.page_number for page in result.pages] == [1, 3]


def test_reject_non_pdf_filename():
    with pytest.raises(ValueError):
        extract_knowledge_pdf("act.docx", b"document")


def test_reject_empty_pdf():
    with pytest.raises(PdfExtractionError):
        extract_knowledge_pdf("act.pdf", b"")