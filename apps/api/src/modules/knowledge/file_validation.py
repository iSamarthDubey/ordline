"""Validate uploaded knowledge documents using file signatures and structure."""

from io import BytesIO
from pathlib import PurePath, PurePosixPath
from zipfile import BadZipFile, ZipFile

OFFICE_REQUIRED_ENTRIES = {
    ".docx": {"[Content_Types].xml", "word/document.xml"},
    ".xlsx": {"[Content_Types].xml", "xl/workbook.xml"},
    ".pptx": {"[Content_Types].xml", "ppt/presentation.xml"},
    ".odt": {"mimetype", "content.xml"},
}

MAX_ARCHIVE_ENTRIES = 2_000
MAX_ARCHIVE_UNCOMPRESSED_SIZE = 100 * 1024 * 1024
MAX_ARCHIVE_MEMBER_SIZE = 50 * 1024 * 1024
MAX_COMPRESSION_RATIO = 100


def _safe_archive(archive: ZipFile) -> bool:
    entries = archive.infolist()

    if not entries or len(entries) > MAX_ARCHIVE_ENTRIES:
        return False

    names = [entry.filename for entry in entries]

    if len(names) != len(set(names)):
        return False

    total_size = 0

    for entry in entries:
        path = PurePosixPath(entry.filename)

        if (
            path.is_absolute()
            or ".." in path.parts
            or "\\" in entry.filename
            or entry.filename.startswith("/")
        ):
            return False

        if entry.flag_bits & 0x1:
            return False

        if entry.file_size > MAX_ARCHIVE_MEMBER_SIZE:
            return False

        total_size += entry.file_size

        if total_size > MAX_ARCHIVE_UNCOMPRESSED_SIZE:
            return False

        if entry.file_size:
            if entry.compress_size == 0:
                return False

            ratio = entry.file_size / entry.compress_size
            if ratio > MAX_COMPRESSION_RATIO:
                return False

    return True


def _valid_office_archive(extension: str, content: bytes) -> bool:
    try:
        with ZipFile(BytesIO(content)) as archive:
            if not _safe_archive(archive):
                return False

            if archive.testzip() is not None:
                return False

            names = set(archive.namelist())
            required = OFFICE_REQUIRED_ENTRIES[extension]

            if not required.issubset(names):
                return False

            if extension == ".odt":
                if archive.infolist()[0].filename != "mimetype":
                    return False

                mimetype = archive.getinfo("mimetype")

                if mimetype.compress_type != 0:
                    return False

                if archive.read("mimetype") != b"application/vnd.oasis.opendocument.text":
                    return False
            else:
                content_types = archive.read("[Content_Types].xml")

                if b"Types" not in content_types:
                    return False

            return True

    except (BadZipFile, KeyError, OSError, ValueError):
        return False


def validate_file_signature(filename: str, content: bytes) -> bool:
    extension = PurePath(filename).suffix.lower()

    if not content:
        return False

    if extension in OFFICE_REQUIRED_ENTRIES:
        return _valid_office_archive(extension, content)

    signatures: dict[str, tuple[bytes, ...]] = {
        ".pdf": (b"%PDF-",),
        ".png": (b"\x89PNG\r\n\x1a\n",),
        ".jpg": (b"\xff\xd8\xff",),
        ".jpeg": (b"\xff\xd8\xff",),
        ".tif": (b"II*\x00", b"MM\x00*"),
        ".tiff": (b"II*\x00", b"MM\x00*"),
    }

    if extension in signatures:
        return content.startswith(signatures[extension])

    if extension in {
        ".txt", ".md", ".csv", ".html", ".htm",
        ".json", ".xml", ".rtf",
    }:
        try:
            content.decode("utf-8")
        except UnicodeDecodeError:
            return False

        return bool(content.strip())

    return False