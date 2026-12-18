"""Text extraction for shared statutory knowledge documents."""

import csv
import json
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from html.parser import HTMLParser
from io import BytesIO, StringIO
from pathlib import PurePath

from docx import Document
from docx.table import Table as DocxTable
from docx.text.paragraph import Paragraph
from odf.opendocument import load as load_odt
from odf.table import TableCell, TableRow
from odf.teletype import extractText
from openpyxl import load_workbook
from pptx import Presentation

from src.modules.ingestion.parsers import PdfExtractionError, PdfPlumberExtractor
from src.modules.knowledge.file_validation import validate_file_signature

MAX_XLSX_ROWS_PER_SHEET = 100_000
MAX_XLSX_COLUMNS_PER_SHEET = 500
MAX_EXTRACTED_TEXT_CHARS = 5_000_000
MAX_DOCUMENT_PAGES = 5_000
MAX_PRESENTATION_SLIDES = 2_000
MAX_SHAPES_PER_SLIDE = 500


@dataclass(frozen=True)
class ExtractedPage:
    page_number: int
    text: str


@dataclass(frozen=True)
class ExtractedDocument:
    filename: str
    pages: tuple[ExtractedPage, ...]
    full_text: str


def extract_knowledge_pdf(
    filename: str,
    content: bytes,
    *,
    password: str | None = None,
) -> ExtractedDocument:
    if not filename.lower().endswith(".pdf"):
        raise ValueError("Only PDF documents are supported.")

    if not content:
        raise PdfExtractionError("Uploaded PDF is empty.")

    raw_pages = PdfPlumberExtractor().extract_pages(content, password=password)
    if len(raw_pages) > MAX_DOCUMENT_PAGES:
        raise ValueError("PDF exceeds the page limit.")

    pages = tuple(
        ExtractedPage(page_number=index, text=text)
        for index, text in enumerate(raw_pages, start=1)
        if text
    )

    full_text = "\n\n".join(page.text for page in pages)
    if len(full_text) > MAX_EXTRACTED_TEXT_CHARS:
        raise ValueError("PDF extracted text exceeds the processing limit.")
    return ExtractedDocument(filename=filename, pages=pages, full_text=full_text)


def extract_knowledge_docx(filename: str, content: bytes) -> ExtractedDocument:
    if not filename.lower().endswith(".docx"):
        raise ValueError("Only DOCX documents are supported.")

    if not content:
        raise ValueError("Uploaded DOCX is empty.")

    if not validate_file_signature(filename, content):
        raise ValueError("Invalid or unsafe DOCX archive.")

    try:
        document = Document(BytesIO(content))
    except Exception as exc:
        raise ValueError("Unable to read DOCX document.") from exc

    sections: list[str] = []
    table_index = 0

    for element in document.element.body.iterchildren():
        if element.tag.endswith("}p"):
            paragraph = Paragraph(element, document)
            text = paragraph.text.strip()
            if text:
                sections.append(text)

        elif element.tag.endswith("}tbl"):
            table_index += 1
            table = DocxTable(element, document)
            sections.append(f"[Table {table_index}]")

            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells]
                sections.append(" | ".join(cells))

    full_text = "\n\n".join(sections)

    if not full_text.strip():
        raise ValueError("DOCX contains no extractable text.")
    if len(full_text) > MAX_EXTRACTED_TEXT_CHARS:
        raise ValueError("DOCX extracted text exceeds the processing limit.")

    return ExtractedDocument(
        filename=filename,
        pages=(),
        full_text=full_text,
    )

def extract_knowledge_xlsx(filename: str, content: bytes) -> ExtractedDocument:
    if not filename.lower().endswith(".xlsx"):
        raise ValueError("Only XLSX documents are supported.")
    if not content:
        raise ValueError("Uploaded XLSX is empty.")
    if not validate_file_signature(filename, content):
        raise ValueError("Invalid XLSX archive or unsafe content.")

    try:
        workbook = load_workbook(
            BytesIO(content),
            read_only=True,
            data_only=False,
        )
    except Exception as exc:
        raise ValueError("Unable to read XLSX document.") from exc

    sections: list[str] = []
    try:
        for worksheet in workbook.worksheets:
            if (worksheet.max_row or 0) > MAX_XLSX_ROWS_PER_SHEET:
                raise ValueError("XLSX worksheet exceeds the row limit.")
            if (worksheet.max_column or 0) > MAX_XLSX_COLUMNS_PER_SHEET:
                raise ValueError("XLSX worksheet exceeds the column limit.")
            sections.append(f"[Worksheet: {worksheet.title}]")
            for row in worksheet.iter_rows():
                values = ["" if cell.value is None else str(cell.value) for cell in row]
                if any(values):
                    sections.append(" | ".join(values))
    finally:
        workbook.close()

    full_text = "\n".join(sections)
    if not full_text.strip():
        raise ValueError("XLSX contains no extractable data.")
    if len(full_text) > MAX_EXTRACTED_TEXT_CHARS:
        raise ValueError("XLSX extracted text exceeds the processing limit.")
    return ExtractedDocument(filename=filename, pages=(), full_text=full_text)


def extract_knowledge_pptx(filename: str, content: bytes) -> ExtractedDocument:
    if not filename.lower().endswith(".pptx"):
        raise ValueError("Only PPTX documents are supported.")

    if not content:
        raise ValueError("Uploaded PPTX is empty.")

    if not validate_file_signature(filename, content):
        raise ValueError("Invalid or unsafe PPTX archive.")

    try:
        presentation = Presentation(BytesIO(content))
    except Exception as exc:
        raise ValueError("Unable to read PPTX document.") from exc

    if len(presentation.slides) > MAX_PRESENTATION_SLIDES:
        raise ValueError("PPTX exceeds the slide limit.")

    sections: list[str] = []

    for slide_number, slide in enumerate(presentation.slides, start=1):
        if len(slide.shapes) > MAX_SHAPES_PER_SLIDE:
            raise ValueError("PPTX slide exceeds the shape limit.")
        sections.append(f"[Slide {slide_number}]")

        for shape in slide.shapes:
            if shape.has_text_frame:
                text = shape.text.strip()
                if text:
                    sections.append(text)

            if shape.has_table:
                for row in shape.table.rows:
                    cells = [cell.text.strip() for cell in row.cells]
                    sections.append(" | ".join(cells))

    full_text = "\n\n".join(sections)

    if not full_text.strip():
        raise ValueError("PPTX contains no extractable text.")
    if len(full_text) > MAX_EXTRACTED_TEXT_CHARS:
        raise ValueError("PPTX extracted text exceeds the processing limit.")

    return ExtractedDocument(
        filename=filename,
        pages=(),
        full_text=full_text,
    )

def extract_knowledge_odt(filename: str, content: bytes) -> ExtractedDocument:
    if not filename.lower().endswith(".odt"):
        raise ValueError("Only ODT documents are supported.")

    if not content:
        raise ValueError("Uploaded ODT is empty.")

    if not validate_file_signature(filename, content):
        raise ValueError("Invalid or unsafe ODT archive.")

    try:
        document = load_odt(BytesIO(content))
    except Exception as exc:
        raise ValueError("Unable to read ODT document.") from exc

    sections: list[str] = []
    table_index = 0

    for element in document.text.childNodes:
        tag_name = getattr(element, "tagName", "")

        if tag_name in ("text:h", "text:p"):
            text = extractText(element).strip()
            if text:
                sections.append(text)

        elif tag_name == "table:table":
            table_index += 1
            sections.append(f"[Table {table_index}]")

            for row in element.getElementsByType(TableRow):
                cells = [
                    extractText(cell).strip()
                    for cell in row.getElementsByType(TableCell)
                ]
                sections.append(" | ".join(cells))

    full_text = "\n\n".join(sections)

    if not full_text.strip():
        raise ValueError("ODT contains no extractable text.")
    if len(full_text) > MAX_EXTRACTED_TEXT_CHARS:
        raise ValueError("ODT extracted text exceeds the processing limit.")

    return ExtractedDocument(
        filename=filename,
        pages=(),
        full_text=full_text,
    )


def extract_knowledge_text(filename: str, content: bytes) -> ExtractedDocument:
    """Extract supported UTF-8 text formats without executing embedded content."""
    extension = PurePath(filename).suffix.lower()
    supported = {".txt", ".md", ".csv", ".html", ".htm", ".json", ".xml", ".rtf"}
    if extension not in supported:
        raise ValueError("Unsupported text document format.")
    if not content:
        raise ValueError("Uploaded text document is empty.")
    try:
        raw_text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValueError("Text document must be UTF-8 encoded.") from exc
    if not raw_text.strip():
        raise ValueError("Text document contains no extractable content.")

    if extension == ".json":
        try:
            parsed = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            raise ValueError("Invalid JSON document.") from exc
        text = json.dumps(parsed, ensure_ascii=False, indent=2)
    elif extension == ".xml":
        if re.search(r"<!(?:DOCTYPE|ENTITY)\b", raw_text, flags=re.IGNORECASE):
            raise ValueError("XML document contains disallowed DOCTYPE or ENTITY declarations.")
        try:
            root = ET.fromstring(raw_text)
        except ET.ParseError as exc:
            raise ValueError("Invalid XML document.") from exc
        text = "\n".join(part.strip() for part in root.itertext() if part.strip())
    elif extension == ".csv":
        try:
            rows = list(csv.reader(StringIO(raw_text), strict=True))
        except csv.Error as exc:
            raise ValueError("Invalid CSV document.") from exc
        text = "\n".join(" | ".join(cell.strip() for cell in row) for row in rows)
    elif extension in {".html", ".htm"}:
        class VisibleTextParser(HTMLParser):
            def __init__(self) -> None:
                super().__init__(convert_charrefs=True)
                self.parts: list[str] = []
                self.hidden_depth = 0

            def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
                if tag.lower() in {"script", "style", "noscript"}:
                    self.hidden_depth += 1

            def handle_endtag(self, tag: str) -> None:
                if tag.lower() in {"script", "style", "noscript"} and self.hidden_depth:
                    self.hidden_depth -= 1

            def handle_data(self, data: str) -> None:
                if not self.hidden_depth and data.strip():
                    self.parts.append(data.strip())

        parser = VisibleTextParser()
        parser.feed(raw_text)
        parser.close()
        text = "\n".join(parser.parts)
    elif extension == ".rtf":
        text = re.sub(r"\\'[0-9a-fA-F]{2}", " ", raw_text)
        text = re.sub(r"\\[a-zA-Z]+-?\d* ?|[{}]", " ", text)
        text = re.sub(r"\s+", " ", text).strip()
    else:
        text = raw_text

    if not text.strip():
        raise ValueError("Text document contains no extractable content.")
    if len(text) > MAX_EXTRACTED_TEXT_CHARS:
        raise ValueError("Text document exceeds the extraction limit.")
    return ExtractedDocument(filename=filename, pages=(), full_text=text)


def extract_knowledge_document(filename: str, content: bytes) -> ExtractedDocument:
    """Dispatch to the strict extractor matching the uploaded file extension."""
    extension = PurePath(filename).suffix.lower()
    extractors = {
        ".pdf": extract_knowledge_pdf,
        ".docx": extract_knowledge_docx,
        ".xlsx": extract_knowledge_xlsx,
        ".pptx": extract_knowledge_pptx,
        ".odt": extract_knowledge_odt,
        ".txt": extract_knowledge_text,
        ".md": extract_knowledge_text,
        ".csv": extract_knowledge_text,
        ".html": extract_knowledge_text,
        ".htm": extract_knowledge_text,
        ".json": extract_knowledge_text,
        ".xml": extract_knowledge_text,
        ".rtf": extract_knowledge_text,
    }
    extractor = extractors.get(extension)
    if extractor is None:
        raise ValueError("Unsupported knowledge document format.")
    return extractor(filename, content)
