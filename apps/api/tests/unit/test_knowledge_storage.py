import hashlib

import pytest

from src.modules.knowledge.storage import (
    calculate_sha256,
    store_knowledge_document,
)


def test_calculate_sha256():
    assert calculate_sha256(b"ordline") == hashlib.sha256(b"ordline").hexdigest()


def test_store_document(tmp_path, monkeypatch):
    from src.core.config import get_settings

    monkeypatch.setattr(
        get_settings(),
        "KNOWLEDGE_STORAGE_DIR",
        str(tmp_path),
    )

    content = b"official document content"
    digest = calculate_sha256(content)

    stored_key = store_knowledge_document(content, digest)

    assert stored_key == f"{digest[:2]}/{digest}"
    assert (tmp_path / stored_key).read_bytes() == content


def test_reject_mismatched_hash(tmp_path, monkeypatch):
    from src.core.config import get_settings

    monkeypatch.setattr(
        get_settings(),
        "KNOWLEDGE_STORAGE_DIR",
        str(tmp_path),
    )

    with pytest.raises(ValueError, match="does not match"):
        store_knowledge_document(b"content", "0" * 64)


def test_deduplicate_existing_document(tmp_path, monkeypatch):
    from src.core.config import get_settings

    monkeypatch.setattr(
        get_settings(),
        "KNOWLEDGE_STORAGE_DIR",
        str(tmp_path),
    )

    content = b"same document"
    digest = calculate_sha256(content)

    first = store_knowledge_document(content, digest)
    second = store_knowledge_document(content, digest)

    assert first == second

def test_reject_corrupted_existing_document(tmp_path, monkeypatch):
    from src.core.config import get_settings

    monkeypatch.setattr(
        get_settings(),
        "KNOWLEDGE_STORAGE_DIR",
        str(tmp_path),
    )

    content = b"original document"
    digest = calculate_sha256(content)

    stored_key = store_knowledge_document(content, digest)
    (tmp_path / stored_key).write_bytes(b"corrupted document")

    with pytest.raises(ValueError, match="integrity check"):
        store_knowledge_document(content, digest)