"""3-Tier Voucher Classifier Agent: Exact Rule -> Hybrid RAG -> Hallucination-Guarded LLM."""

import json
import re
from decimal import Decimal
from typing import Literal, Protocol

import httpx
from pydantic import BaseModel, ConfigDict, Field

from src.modules.rag.protocols import RagCandidate, RagSearchResult

_PAN_RE = re.compile(r"\b([A-Z]{5})([0-9]{4})([A-Z])\b")
_ACC_RE = re.compile(r"\b([0-9]{6,14})([0-9]{4})\b")
_WORD_RE = re.compile(r"[a-z0-9]+")


def _mask_narration(text: str) -> str:
    return _ACC_RE.sub(r"XXXXXX\2", _PAN_RE.sub(r"XXXXX\2\3", text))


def _select_candidate_ledgers(
    available_ledgers: tuple[str, ...],
    masked_narration: str,
    rag_candidates: tuple[RagCandidate, ...],
    limit: int = 150,
) -> list[str]:
    """Rank ledgers by RAG evidence and narration token overlap instead of blind slicing."""
    if len(available_ledgers) <= limit:
        return list(available_ledgers)

    rag_ledgers = {
        str(c.metadata.get("tally_ledger", "")).strip()
        for c in rag_candidates
        if c.metadata.get("tally_ledger")
    }
    narration_tokens = set(_WORD_RE.findall(masked_narration.lower()))

    def _rank_key(item: tuple[int, str]) -> tuple[int, int, int]:
        idx, name = item
        in_rag = 1 if name in rag_ledgers else 0
        overlap = len(narration_tokens & set(_WORD_RE.findall(name.lower())))
        return (-in_rag, -overlap, idx)

    ranked = sorted(enumerate(available_ledgers), key=_rank_key)
    return [name for _, name in ranked[:limit]]


class _StrictModel(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


class Tier1RuleInput(_StrictModel):
    match_token: str = Field(min_length=2, max_length=160)
    ledger_name: str = Field(min_length=1, max_length=200)
    gst_treatment: str = Field(default="None", max_length=120)
    tds_section: str = Field(default="None", max_length=40)


class ClassificationRequest(_StrictModel):
    client_id: int = Field(gt=0)
    narration: str = Field(min_length=1, max_length=1000)
    amount: Decimal = Field(gt=0, max_digits=18, decimal_places=2)
    is_debit: bool
    available_ledgers: tuple[str, ...] = Field(default=(), max_length=2000)
    tier1_rules: tuple[Tier1RuleInput, ...] = Field(default=(), max_length=1000)
    fallback_ledger: str = Field(default="Suspense Account", min_length=1, max_length=200)


class ClassificationDecision(_StrictModel):
    tally_ledger: str
    voucher_type: Literal["Payment", "Receipt"]
    gst_treatment: str
    tds_section: str
    confidence: float = Field(ge=0.0, le=1.0)
    source_tier: Literal["exact_rule", "hybrid_rag", "llm_fallback", "human_fallback"]
    needs_human_review: bool
    reason: str
    rag_evidence_ids: tuple[int, ...] = ()


class LLMClassificationSuggestion(_StrictModel):
    tally_ledger: str = Field(min_length=1, max_length=200)
    gst_treatment: str = Field(default="None", max_length=120)
    tds_section: str = Field(default="None", max_length=40)
    confidence: float = Field(ge=0.0, le=1.0)
    reason: str = Field(min_length=1, max_length=400)


class RagSearcherPort(Protocol):
    async def search(
        self,
        query: str,
        *,
        client_id: int | None = None,
        scopes: tuple[str, ...] = ("client_memory", "statutory_law"),
        top_k: int = 5,
    ) -> RagSearchResult: ...


class LLMClassifierPort(Protocol):
    async def classify(
        self,
        *,
        masked_narration: str,
        amount: Decimal,
        voucher_type: Literal["Payment", "Receipt"],
        available_ledgers: tuple[str, ...],
        rag_candidates: tuple[RagCandidate, ...],
    ) -> LLMClassificationSuggestion: ...


class OpenAICompatibleClassifier:
    """Structured JSON classification over OpenAI/Gemini/Ollama `/chat/completions`."""

    def __init__(
        self,
        *,
        base_url: str,
        api_key: str,
        model: str,
        timeout: float = 30.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self._transport = transport

    async def classify(
        self,
        *,
        masked_narration: str,
        amount: Decimal,
        voucher_type: Literal["Payment", "Receipt"],
        available_ledgers: tuple[str, ...],
        rag_candidates: tuple[RagCandidate, ...],
    ) -> LLMClassificationSuggestion:
        is_local = "127.0.0.1" in self.base_url or "localhost" in self.base_url
        if not self.api_key and not is_local:
            raise RuntimeError("LLM_API_KEY is not configured for remote classification.")
        context_lines = [
            f"- [{c.scope}#{c.chunk_id}] {c.content}" for c in rag_candidates
        ]
        candidate_ledgers = _select_candidate_ledgers(
            available_ledgers, masked_narration, rag_candidates
        )
        user_payload = {
            "voucher_type": voucher_type,
            "amount_inr": str(amount),
            "masked_narration": masked_narration,
            "allowed_tally_ledgers": candidate_ledgers,
            "rag_evidence": context_lines,
        }
        system_msg = (
            "You are an Indian Chartered Accountant classification assistant. "
            "Pick ONE ledger strictly from allowed_tally_ledgers (if provided). "
            "Return ONLY valid JSON with keys: tally_ledger, gst_treatment, tds_section, "
            "confidence (0..1), reason."
        )
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        req_body = {
            "model": self.model,
            "temperature": 0.0,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_msg},
                {"role": "user", "content": json.dumps(user_payload)},
            ],
        }
        async with httpx.AsyncClient(
            base_url=self.base_url, timeout=self.timeout, transport=self._transport
        ) as client:
            resp = await client.post("/chat/completions", headers=headers, json=req_body)
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
        return LLMClassificationSuggestion.model_validate_json(content)


class VoucherClassifierAgent:
    """Deterministic-first 3-tier accounting classifier with strict ledger validation."""

    def __init__(
        self,
        rag: RagSearcherPort,
        llm: LLMClassifierPort | None = None,
        *,
        rag_direct_threshold: float = 0.80,
        review_threshold: float = 0.70,
    ) -> None:
        self.rag = rag
        self.llm = llm
        self.rag_direct_threshold = rag_direct_threshold
        self.review_threshold = review_threshold

    @staticmethod
    def _ledger_allowed(ledger_name: str, allowed: tuple[str, ...]) -> bool:
        return not allowed or ledger_name in allowed

    async def classify(self, request: ClassificationRequest) -> ClassificationDecision:
        voucher_type: Literal["Payment", "Receipt"] = "Payment" if request.is_debit else "Receipt"
        upper_narration = request.narration.upper()

        # Tier 1: Deterministic exact rule match (zero RAG, zero LLM cost)
        ordered_rules = sorted(
            request.tier1_rules, key=lambda r: (-len(r.match_token), r.ledger_name)
        )
        for rule in ordered_rules:
            if rule.match_token.upper() in upper_narration and self._ledger_allowed(
                rule.ledger_name, request.available_ledgers
            ):
                return ClassificationDecision(
                    tally_ledger=rule.ledger_name,
                    voucher_type=voucher_type,
                    gst_treatment=rule.gst_treatment,
                    tds_section=rule.tds_section,
                    confidence=0.99,
                    source_tier="exact_rule",
                    needs_human_review=False,
                    reason=f"Matched Tier-1 confirmed rule token '{rule.match_token}'.",
                )

        # Tier 2: 7-stage Hybrid RAG retrieval (Client Memory + Statutory Law)
        rag_result = await self.rag.search(
            request.narration,
            client_id=request.client_id,
            scopes=("client_memory", "statutory_law"),
            top_k=5,
        )
        evidence_ids = tuple(c.chunk_id for c in rag_result.candidates)
        for cand in rag_result.candidates:
            score = cand.rerank_score if cand.rerank_score is not None else 0.0
            ledger = str(cand.metadata.get("tally_ledger", "")).strip()
            if (
                cand.scope == "client_memory"
                and score >= self.rag_direct_threshold
                and ledger
                and self._ledger_allowed(ledger, request.available_ledgers)
            ):
                return ClassificationDecision(
                    tally_ledger=ledger,
                    voucher_type=voucher_type,
                    gst_treatment=str(cand.metadata.get("gst_treatment", "None")),
                    tds_section=str(cand.metadata.get("tds_section", "None")),
                    confidence=round(score, 4),
                    source_tier="hybrid_rag",
                    needs_human_review=False,
                    reason=f"High-confidence Client Memory match (chunk #{cand.chunk_id}).",
                    rag_evidence_ids=evidence_ids,
                )

        # Tier 3: LLM classification grounded in RAG + allowed Tally ledgers
        if self.llm is None:
            return ClassificationDecision(
                tally_ledger=request.fallback_ledger,
                voucher_type=voucher_type,
                gst_treatment="None",
                tds_section="None",
                confidence=rag_result.max_score,
                source_tier="human_fallback",
                needs_human_review=True,
                reason="No Tier-1 rule or high-confidence RAG match; LLM unavailable.",
                rag_evidence_ids=evidence_ids,
            )

        suggestion = await self.llm.classify(
            masked_narration=_mask_narration(request.narration),
            amount=request.amount,
            voucher_type=voucher_type,
            available_ledgers=request.available_ledgers,
            rag_candidates=rag_result.candidates,
        )
        # Hallucination guard: never accept a ledger absent from synced Tally masters
        if not self._ledger_allowed(suggestion.tally_ledger, request.available_ledgers):
            return ClassificationDecision(
                tally_ledger=request.fallback_ledger,
                voucher_type=voucher_type,
                gst_treatment="None",
                tds_section="None",
                confidence=0.20,
                source_tier="human_fallback",
                needs_human_review=True,
                reason=(
                    f"LLM suggested '{suggestion.tally_ledger}', which is not in synced Tally "
                    "ledgers; routed to CA review."
                ),
                rag_evidence_ids=evidence_ids,
            )

        return ClassificationDecision(
            tally_ledger=suggestion.tally_ledger,
            voucher_type=voucher_type,
            gst_treatment=suggestion.gst_treatment,
            tds_section=suggestion.tds_section,
            confidence=round(suggestion.confidence, 4),
            source_tier="llm_fallback",
            needs_human_review=suggestion.confidence < self.review_threshold,
            reason=suggestion.reason,
            rag_evidence_ids=evidence_ids,
        )
