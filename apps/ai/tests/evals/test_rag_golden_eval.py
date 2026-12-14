"""Golden evaluation suite verifying Hybrid RAG retrieval quality on Indian CA scenarios."""

from src.modules.rag.chunker import build_client_mapping_chunk, chunk_markdown_document
from src.modules.rag.engine import (
    apply_confidence_gate,
    build_contextual_text,
    normalize_bank_query,
    reciprocal_rank_fusion,
)
from src.modules.rag.protocols import RagCandidate
from src.modules.rag.providers import LexicalFallbackReranker

_STATUTORY_MD = """# CGST Act
## Section 17(5) Blocked Input Tax Credit
Food, beverages, outdoor catering, beauty treatment, and health services are blocked
under Section 17(5).

# Income Tax Act
## Section 194C Contractor Payments
Payments to contractors and transport logistics attract TDS under Section 194C
at 1% for individuals or 2% for companies.

## Section 194J Professional and Technical Fees
Professional, legal, audit, consulting, and cloud technical fees attract TDS
under Section 194J at 10% or 2%.

## Section 43B(h) MSME Payables
Amounts payable to micro or small enterprises beyond 45 days are disallowed
under Section 43B(h) until actually paid.
"""


async def test_golden_ca_eval_recall_at_3() -> None:
    law_chunks = chunk_markdown_document(
        source_name="india_tax.md", markdown_text=_STATUTORY_MD, act_name="India Tax"
    )
    client_chunks = [
        build_client_mapping_chunk(
            client_id=1,
            vendor_name="Zomato Media",
            narration_pattern="UPI ZOMATO MEDIA",
            tally_ledger="Staff Welfare Expenses",
            gst_treatment="Blocked ITC Sec 17(5)",
            tds_section="None",
        ),
        build_client_mapping_chunk(
            client_id=1,
            vendor_name="ABC Logistics Pvt Ltd",
            narration_pattern="NEFT ABC LOGISTICS",
            tally_ledger="Freight Inward",
            gst_treatment="18% CGST+SGST",
            tds_section="194C",
        ),
    ]
    corpus = law_chunks + client_chunks
    corpus_texts = [build_contextual_text(c.context_header, c.content) for c in corpus]
    reranker = LexicalFallbackReranker()

    golden_cases = [
        ("UPI/98234112/DR/ZOMATO MEDIA/HDFC", "Staff Welfare Expenses"),
        ("NEFT/77812399/ABC LOGISTICS FREIGHT", "194C"),
        ("MSME supplier payment overdue 45 days", "43B(h)"),
        ("Outdoor catering lunch bill blocked credit", "17(5)"),
        ("Audit consulting legal fee TDS section", "194J"),
    ]

    hits_at_3 = 0
    for raw_query, expected_substring in golden_cases:
        normalized = normalize_bank_query(raw_query)
        scores = await reranker.score(normalized, corpus_texts)
        ranked_ids = [idx for idx, _ in sorted(enumerate(scores), key=lambda x: -x[1])]
        fused = reciprocal_rank_fusion(ranked_ids, ranked_ids, limit=6)
        candidates = [
            RagCandidate(
                chunk_id=chunk_id,
                scope=corpus[chunk_id].scope,
                source_name=corpus[chunk_id].source_name,
                content=corpus[chunk_id].content,
                rrf_score=score,
                rerank_score=scores[chunk_id],
            )
            for chunk_id, score in fused
        ]
        result = apply_confidence_gate(
            candidates, normalized_query=normalized, min_score=0.2, top_k=3
        )
        assert not result.needs_human_review, f"Expected confident hit for: {raw_query}"
        if any(expected_substring in c.content for c in result.candidates):
            hits_at_3 += 1

    assert hits_at_3 == len(golden_cases)
