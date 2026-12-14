"""Deterministic Form 26Q (Non-Salary Vendor TDS) calculation & summary engine."""

from collections.abc import Sequence
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from src.core.evidence import Amount, FrozenModel, canonical_digest

TAN = Annotated[str, Field(pattern=r"^[A-Z]{4}[0-9]{5}[A-Z]$")]
PAN = Annotated[str, Field(pattern=r"^[A-Z]{5}[0-9]{4}[A-Z]$")]
FinancialYear = Annotated[str, Field(pattern=r"^[0-9]{4}-[0-9]{2}$")]
Quarter = Literal["Q1", "Q2", "Q3", "Q4"]
TDSSection = Literal[
    "194C_IND", "194C_CORP", "194J_TECH", "194J_PROF", "194I_PLANT", "194I_LAND", "194H"
]

# Statutory Indian TDS standard rates (when valid PAN is furnished)
_SECTION_RATES: dict[TDSSection, Decimal] = {
    "194C_IND": Decimal("0.01"),
    "194C_CORP": Decimal("0.02"),
    "194J_TECH": Decimal("0.02"),
    "194J_PROF": Decimal("0.10"),
    "194I_PLANT": Decimal("0.02"),
    "194I_LAND": Decimal("0.10"),
    "194H": Decimal("0.05"),
}
_NO_PAN_HIGHER_RATE = Decimal("0.20")  # Section 206AA


class VendorPaymentForTDS(FrozenModel):
    """Single vendor payment subject to Form 26Q TDS computation."""

    vendor_name: str = Field(min_length=1, max_length=200)
    vendor_pan: PAN | None = None
    section: TDSSection
    gross_amount: Amount = Field(gt=0)
    tds_already_deducted: Amount = Decimal("0.00")


class TDS26QDeducteeLine(FrozenModel):
    vendor_name: str
    vendor_pan_masked: str
    section: TDSSection
    gross_amount: Amount
    applicable_rate: Decimal
    expected_tds: Amount
    tds_already_deducted: Amount
    short_deduction: Decimal


class TDS26QSummary(FrozenModel):
    financial_year: FinancialYear
    quarter: Quarter
    deductor_tan: TAN
    deductee_count: int = Field(ge=0)
    total_gross_amount: Amount
    total_expected_tds: Amount
    total_deducted_tds: Amount
    total_shortfall: Decimal
    basis_digest: str
    lines: tuple[TDS26QDeducteeLine, ...]


def build_tds_26q_summary(
    *,
    financial_year: str,
    quarter: Quarter,
    deductor_tan: str,
    payments: Sequence[VendorPaymentForTDS],
) -> TDS26QSummary:
    """Compute deterministic Form 26Q TDS liability including Section 206AA missing-PAN rate."""
    if not payments:
        raise ValueError("Provide at least one vendor payment for Form 26Q computation.")

    lines: list[TDS26QDeducteeLine] = []
    for pay in sorted(payments, key=lambda p: (p.section, p.vendor_name)):
        base_rate = _SECTION_RATES[pay.section]
        rate = max(base_rate, _NO_PAN_HIGHER_RATE) if pay.vendor_pan is None else base_rate
        expected_tds = (pay.gross_amount * rate).quantize(Decimal("1."))  # Sec 288B nearest rupee
        shortfall = (expected_tds - pay.tds_already_deducted).quantize(Decimal("0.01"))
        masked_pan = (
            f"XXXXX{pay.vendor_pan[5:]}" if pay.vendor_pan is not None else "NO_PAN_206AA"
        )
        lines.append(
            TDS26QDeducteeLine(
                vendor_name=pay.vendor_name,
                vendor_pan_masked=masked_pan,
                section=pay.section,
                gross_amount=pay.gross_amount,
                applicable_rate=rate,
                expected_tds=expected_tds,
                tds_already_deducted=pay.tds_already_deducted,
                short_deduction=shortfall,
            )
        )

    total_gross = sum((line.gross_amount for line in lines), Decimal("0.00"))
    total_expected = sum((line.expected_tds for line in lines), Decimal("0.00"))
    total_deducted = sum((line.tds_already_deducted for line in lines), Decimal("0.00"))
    total_shortfall = (total_expected - total_deducted).quantize(Decimal("0.01"))
    digest = canonical_digest(
        ("tds_26q_v1", financial_year, quarter, deductor_tan, lines)
    )
    return TDS26QSummary(
        financial_year=financial_year,
        quarter=quarter,
        deductor_tan=deductor_tan,
        deductee_count=len(lines),
        total_gross_amount=total_gross,
        total_expected_tds=total_expected,
        total_deducted_tds=total_deducted,
        total_shortfall=total_shortfall,
        basis_digest=digest,
        lines=tuple(lines),
    )
