"""Pure deterministic 7-stage Hybrid RAG primitives (zero DB/HTTP side effects)."""

import hashlib
import re
from collections.abc import Sequence

from src.modules.rag.protocols import RagCandidate, RagScope, RagSearchResult

_BANK_NOISE_RE = re.compile(
    r"\b(?:UPI|NEFT|RTGS|IMPS|ACH|NACH|POS|ATM|REF|TXN|UTR)[/\-:\s]*[A-Z0-9]*\d{4,}[A-Z0-9]*\b",
    re.IGNORECASE,
)
_MULTISPACE_RE = re.compile(r"\s+")
_TAX_CODE_RE = re.compile(
    r"\b(\d+[A-Za-z]{0,4})\s*\(\s*([A-Za-z0-9]+)\s*\)"
    r"|\b(\d{2,3})[-\s]?([A-Za-z]{1,4})\b",
)


def extract_tax_code_tokens(text: str) -> str:
    """Normalize Indian section codes (17(5)->17_5, 43B(h)->43b_h, 194-J->194j) for FTS."""
    tokens: list[str] = []
    seen: set[str] = set()
    for match in _TAX_CODE_RE.finditer(text):
        if match.group(1) and match.group(2):
            tok = f"{match.group(1).lower()}_{match.group(2).lower()}"
        else:
            tok = f"{match.group(3).lower()}{match.group(4).lower()}"
        if tok not in seen:
            seen.add(tok)
            tokens.append(tok)
    return " ".join(tokens)


def derive_scope_key(scope: RagScope, client_id: int | None) -> str:
    """Return canonical isolation key matching the Postgres scope check constraint."""
    if scope == "statutory_law":
        if client_id is not None:
            raise ValueError("statutory_law chunks must not belong to a specific client_id.")
        return "statutory_law"
    if scope == "client_memory":
        if client_id is None or client_id <= 0:
            raise ValueError("client_memory chunks require a positive client_id.")
        return f"client:{client_id}"
    raise ValueError(f"Unsupported RAG scope: {scope}")


def build_contextual_text(context_header: str, content: str) -> str:
    """Prepend a structured context header so chunks retain meaning when retrieved alone."""
    header = context_header.strip()
    body = content.strip()
    if not header or not body:
        raise ValueError("Both context_header and content must be non-empty.")
    return f"[{header}]\n{body}"


def compute_chunk_digest(scope_key: str, contextualized_text: str) -> str:
    """Deterministic SHA-256 identity for idempotent ingestion and deduplication."""
    payload = f"{scope_key}\n{contextualized_text}".encode()
    return hashlib.sha256(payload).hexdigest()


def normalize_bank_query(raw_query: str) -> str:
    """Strip noisy transaction reference IDs for cleaner semantic embeddings.

    Raw tokens should still be passed to BM25/tsvector search when exact IDs matter.
    """
    cleaned = _BANK_NOISE_RE.sub(" ", raw_query)
    cleaned = cleaned.replace("/", " ").replace("-", " ")
    cleaned = _MULTISPACE_RE.sub(" ", cleaned).strip()
    return cleaned or raw_query.strip()


def reciprocal_rank_fusion(
    vector_ranked_ids: Sequence[int],
    keyword_ranked_ids: Sequence[int],
    *,
    k: int = 60,
    limit: int = 20,
) -> list[tuple[int, float]]:
    """Merge dense vector and keyword ranks using Reciprocal Rank Fusion (RRF)."""
    if k <= 0 or limit <= 0:
        raise ValueError("RRF k and limit must be positive integers.")
    scores: dict[int, float] = {}
    for ranked_ids in (vector_ranked_ids, keyword_ranked_ids):
        for rank, chunk_id in enumerate(ranked_ids, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + rank)
    ordered = sorted(scores.items(), key=lambda item: (-item[1], item[0]))
    return ordered[:limit]


def apply_confidence_gate(
    candidates: Sequence[RagCandidate],
    *,
    normalized_query: str,
    min_score: float = 0.35,
    top_k: int = 5,
) -> RagSearchResult:
    """Filter reranked candidates and flag low-confidence queries for human review."""
    if not 0.0 <= min_score <= 1.0:
        raise ValueError("min_score must be between 0.0 and 1.0.")
    if top_k <= 0:
        raise ValueError("top_k must be a positive integer.")

    scored = sorted(
        candidates,
        key=lambda item: (
            -(item.rerank_score if item.rerank_score is not None else item.rrf_score),
            -item.rrf_score,
            item.chunk_id,
        ),
    )[:top_k]

    if not scored:
        return RagSearchResult(
            normalized_query=normalized_query,
            candidates=(),
            needs_human_review=True,
            max_score=0.0,
        )

    top = scored[0]
    max_score = top.rerank_score if top.rerank_score is not None else min(top.rrf_score, 1.0)
    needs_review = top.rerank_score is None or top.rerank_score < min_score
    accepted = tuple(
        c for c in scored if c.rerank_score is None or c.rerank_score >= min_score
    )
    return RagSearchResult(
        normalized_query=normalized_query,
        candidates=accepted,
        needs_human_review=needs_review,
        max_score=round(max_score, 6),
    )
