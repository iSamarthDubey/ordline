from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile

from src.modules.knowledge.file_validation import validate_file_signature


def test_valid_pdf_signature():
    assert validate_file_signature("act.pdf", b"%PDF-1.7 document")


def test_reject_invalid_pdf_signature():
    assert not validate_file_signature("act.pdf", b"not a pdf")


def test_valid_png_signature():
    assert validate_file_signature("scan.png", b"\x89PNG\r\n\x1a\nimage")


def test_valid_jpeg_signature():
    assert validate_file_signature("scan.jpg", b"\xff\xd8\xffimage")


def test_valid_text_document():
    assert validate_file_signature("act.txt", b"Income Tax Act")


def test_reject_invalid_utf8_text():
    assert not validate_file_signature("act.txt", b"\xff\xfe\xfa")


def test_reject_unsupported_office_file():
    assert not validate_file_signature("report.docx", b"PK\x03\x04")

def test_valid_html():
    assert validate_file_signature("act.html", b"<html><body>Act</body></html>")


def test_valid_json():
    assert validate_file_signature("data.json", b'{"section": 1}')


def test_valid_xml():
    assert validate_file_signature("rules.xml", b"<rules></rules>")


def test_valid_csv():
    assert validate_file_signature("data.csv", b"date,amount\n2026-01-01,100")


def test_valid_markdown():
    assert validate_file_signature("act.md", b"# Income Tax Act")


def test_valid_rtf():
    assert validate_file_signature("document.rtf", b"{\\rtf1 document}")


def test_reject_empty_text():
    assert not validate_file_signature("empty.txt", b"   ")


def make_office_archive(extension: str) -> bytes:
    required = {
        ".docx": ["[Content_Types].xml", "word/document.xml"],
        ".xlsx": ["[Content_Types].xml", "xl/workbook.xml"],
        ".pptx": ["[Content_Types].xml", "ppt/presentation.xml"],
    }

    output = BytesIO()

    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        if extension == ".odt":
            archive.writestr(
                "mimetype",
                "application/vnd.oasis.opendocument.text",
                compress_type=0,
            )
            archive.writestr("content.xml", b"<document/>")
        else:
            for name in required[extension]:
                archive.writestr(
                    name,
                    b"<Types></Types>" if name.endswith(".xml") else b"content",
                )

    return output.getvalue()
def test_valid_docx():
    assert validate_file_signature("act.docx", make_office_archive(".docx"))


def test_valid_xlsx():
    assert validate_file_signature("accounts.xlsx", make_office_archive(".xlsx"))


def test_valid_pptx():
    assert validate_file_signature("presentation.pptx", make_office_archive(".pptx"))


def test_valid_odt():
    assert validate_file_signature("document.odt", make_office_archive(".odt"))


def test_reject_arbitrary_zip_as_docx():
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        archive.writestr("random.txt", "not a document")

    assert not validate_file_signature("fake.docx", output.getvalue())


def test_reject_corrupt_office_archive():
    assert not validate_file_signature("fake.xlsx", b"PK\x03\x04corrupt")

def make_zip_with_entries(entries):
    output = BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for name, content in entries:
            archive.writestr(name, content)
    return output.getvalue()


def test_reject_office_archive_with_path_traversal():
    content = make_zip_with_entries([
        ("[Content_Types].xml", b"<Types></Types>"),
        ("word/document.xml", b"<document/>"),
        ("../outside.txt", b"malicious"),
    ])

    assert not validate_file_signature("document.docx", content)


def test_reject_office_archive_with_duplicate_entries():
    output = BytesIO()

    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", b"<Types></Types>")
        archive.writestr("word/document.xml", b"<document/>")
        archive.writestr("word/document.xml", b"<malicious/>")

    assert not validate_file_signature("document.docx", output.getvalue())


def test_reject_office_archive_with_too_many_entries():
    entries = [
        ("[Content_Types].xml", b"<Types></Types>"),
        ("word/document.xml", b"<document/>"),
    ]
    entries.extend(
        (f"extra/{index}.txt", b"x")
        for index in range(2_001)
    )

    content = make_zip_with_entries(entries)

    assert not validate_file_signature("document.docx", content)


def test_reject_office_archive_with_oversized_member():
    content = make_zip_with_entries([
        ("[Content_Types].xml", b"<Types></Types>"),
        ("word/document.xml", b"x" * (50 * 1024 * 1024 + 1)),
    ])

    assert not validate_file_signature("document.docx", content)