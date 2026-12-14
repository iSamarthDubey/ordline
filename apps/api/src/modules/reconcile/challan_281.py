"""Pure deterministic Challan ITNS 281 (TDS/TCS deposit) builder with Sec 288B rounding."""

from decimal import ROUND_HALF_UP, Decimal
from typing import Literal

from src.core.evidence import Amount, FrozenModel, canonical_digest
from src.modules.reconcile.statutory_docs import TAN, AssessmentYear

MajorHead = Literal["0020", "0021"]  # 0020 = Company deductees, 0021 = Non-company
MinorHead = Literal["200", "400"]  # 200 = TDS payable by taxpayer, 400 = Regular assessment


class Challan281Input(FrozenModel):
    deductor_tan: TAN
    assessment_year: AssessmentYear
    major_head: MajorHead
    minor_head: MinorHead = "200"
    section_code: str
    tds_amount: Amount
    surcharge: Amount = Decimal("0.00")
    education_cess: Amount = Decimal("0.00")
    interest: Amount = Decimal("0.00")
    fee_234e: Amount = Decimal("0.00")


class Challan281Summary(FrozenModel):
    deductor_tan: TAN
    assessment_year: AssessmentYear
    major_head: MajorHead
    minor_head: MinorHead
    section_code: str
    tds_amount: Amount
    surcharge: Amount
    education_cess: Amount
    interest: Amount
    fee_234e: Amount
    raw_total: Amount
    total_payable_288b: Amount
    basis_digest: str


def round_sec_288b(amount: Decimal) -> Decimal:
    """Round total challan payable to nearest multiple of ten rupees u/s 288B."""
    return (amount / Decimal("10")).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * Decimal("10")


def build_challan_281(payload: Challan281Input) -> Challan281Summary:
    """Build a deterministic Challan ITNS 281 deposit summary."""
    raw_total = (
        payload.tds_amount
        + payload.surcharge
        + payload.education_cess
        + payload.interest
        + payload.fee_234e
    ).quantize(Decimal("0.01"))
    payable = round_sec_288b(raw_total).quantize(Decimal("0.01"))
    digest = canonical_digest(
        (
            "challan_281_v1",
            payload.deductor_tan,
            payload.assessment_year,
            payload.major_head,
            payload.minor_head,
            payload.section_code,
            str(payable),
        )
    )
    return Challan281Summary(
        deductor_tan=payload.deductor_tan,
        assessment_year=payload.assessment_year,
        major_head=payload.major_head,
        minor_head=payload.minor_head,
        section_code=payload.section_code,
        tds_amount=payload.tds_amount.quantize(Decimal("0.01")),
        surcharge=payload.surcharge.quantize(Decimal("0.01")),
        education_cess=payload.education_cess.quantize(Decimal("0.01")),
        interest=payload.interest.quantize(Decimal("0.01")),
        fee_234e=payload.fee_234e.quantize(Decimal("0.01")),
        raw_total=raw_total,
        total_payable_288b=payable,
        basis_digest=digest,
    )
