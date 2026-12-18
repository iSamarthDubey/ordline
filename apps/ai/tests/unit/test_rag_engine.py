"""Unit tests for the pure deterministic Hybrid RAG engine primitives."""

import pytest

from src.modules.rag.engine import (
    apply_confidence_gate,
    build_contextual_text,
    normalize_bank_query,
    reciprocal_rank_fusion,
)
from src.modules.rag.protocols import RagCandidate


def test_build_contextual_text_prepends_header() -> None:
    text = build_contextual_text("CGST Act | Sec 17(5)", "Food & beverages are blocked.")
    assert text == "[CGST Act | Sec 17(5)]\nFood & beverages are blocked."


def test_build_contextual_text_rejects_empty() -> None:
    with pytest.raises(ValueError):
        build_contextual_text("   ", "Valid body")


def test_normalize_bank_query_strips_transaction_noise() -> None:
    raw = "UPI/4192837192/DR/ZOMATO MEDIA PVT LTD/HDFC0001234"
    normalized = normalize_bank_query(raw)
    assert "4192837192" not in normalized
    assert "ZOMATO MEDIA PVT LTD" in normalized


def test_reciprocal_rank_fusion_boosts_items_in_both_lists() -> None:
    # Chunk 10 appears at rank 2 in vector and rank 1 in keyword -> beats rank 1 only in vector
    merged = reciprocal_rank_fusion(
        vector_ranked_ids=[99, 10, 5],
        keyword_ranked_ids=[10, 42, 99],
        k=60,
        limit=3,
    )
    assert [chunk_id for chunk_id, _ in merged] == [10, 99, 42]


def test_confidence_gate_flags_low_rerank_scores() -> None:
    candidates = [
        RagCandidate(
            chunk_id=1,
            scope="client_memory",
            source_name="ledger_history",
            content="Zomato -> Staff Welfare",
            rrf_score=0.032,
            rerank_score=0.21,
        )
    ]
    result = apply_confidence_gate(candidates, normalized_query="UNKNOWN VENDOR", min_score=0.35)
    assert result.needs_human_review is True
    assert result.candidates == ()
    assert result.max_score == 0.21


def test_confidence_gate_passes_high_rerank_scores() -> None:
    candidates = [
        RagCandidate(
            chunk_id=1,
            scope="client_memory",
            source_name="ledger_history",
            content="AWS -> Cloud Hosting",
            rrf_score=0.030,
            rerank_score=0.92,
        ),
        RagCandidate(
            chunk_id=2,
            scope="client_memory",
            source_name="ledger_history",
            content="Airtel -> Telephone",
            rrf_score=0.025,
            rerank_score=0.12,
        ),
    ]
    result = apply_confidence_gate(candidates, normalized_query="AWS CLOUD", min_score=0.35)
    assert result.needs_human_review is False
    assert [c.chunk_id for c in result.candidates] == [1]
    assert result.max_score == 0.92


def test_extract_tax_code_tokens_normalizes_indian_sections() -> None:
    from src.modules.rag.engine import extract_tax_code_tokens

    tokens = extract_tax_code_tokens(
        "ITC blocked under Sec 17(5), MSME Sec 43B(h), and TDS 194-J or 115BAC"
    )
    assert tokens == "17_5 43b_h 194j 115bac"
