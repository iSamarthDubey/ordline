"""Zero-trust PII masking helpers for AI prompts, RAG queries, and client memory."""

import re

_PAN_RE = re.compile(r"\b([A-Z]{5})([0-9]{4})([A-Z])\b")
_AADHAAR_RE = re.compile(r"\b([0-9]{4})[\s-]?([0-9]{4})[\s-]?([0-9]{4})\b")
_ACC_RE = re.compile(r"\b([0-9]{6,14})([0-9]{4})\b")


def mask_sensitive_identifiers(text: str) -> str:
    """Mask PAN, Aadhaar, and long bank account numbers before embedding or LLM calls."""
    masked = _PAN_RE.sub(r"XXXXX\2\3", text)
    masked = _ACC_RE.sub(r"XXXXXX\2", masked)
    masked = _AADHAAR_RE.sub(r"XXXX-XXXX-\3", masked)
    return masked
