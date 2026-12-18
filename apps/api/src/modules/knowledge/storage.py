"""Persistent storage for shared regulatory knowledge documents."""

import hashlib
import os
import tempfile
from pathlib import Path

from src.core.config import get_settings


def knowledge_storage_root() -> Path:
    root = Path(get_settings().KNOWLEDGE_STORAGE_DIR).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def calculate_sha256(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def store_knowledge_document(content: bytes, sha256: str) -> str:
    if calculate_sha256(content) != sha256:
        raise ValueError("Document SHA-256 does not match its content.")

    if len(sha256) != 64 or any(char not in "0123456789abcdef" for char in sha256):
        raise ValueError("Invalid SHA-256 identifier.")

    root = knowledge_storage_root()
    destination = root / sha256[:2] / sha256
    destination.parent.mkdir(parents=True, exist_ok=True)

    if destination.exists():
        if calculate_sha256(destination.read_bytes()) != sha256:
            raise ValueError("Existing stored document failed integrity check.")
        return str(destination.relative_to(root))

    descriptor, temporary_name = tempfile.mkstemp(
        prefix=f".{sha256}.",
        suffix=".tmp",
        dir=destination.parent,
    )
    temporary = Path(temporary_name)
    try:
        with os.fdopen(descriptor, "wb") as handle:
            handle.write(content)
            handle.flush()
            os.fsync(handle.fileno())
        try:
            temporary.replace(destination)
        except FileNotFoundError:
            if not destination.exists():
                raise
    finally:
        temporary.unlink(missing_ok=True)

    return str(destination.relative_to(root))