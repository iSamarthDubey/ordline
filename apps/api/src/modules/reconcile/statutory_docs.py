"""Shared immutable statutory form and client-reconciliation DTOs."""

from decimal import Decimal
from enum import StrEnum
from typing import Annotated, Literal

from pydantic import AfterValidator, Field, SecretStr, StringConstraints

from src.core.evidence import Amount, FrozenModel


def _consecutive_years(value: str) -> str:
    start, end = map(int, value.split("-"))
    if not 1900 <= start < 9999 or (start + 1) % 100 != end:
        raise ValueError("Use consecutive years in YYYY-YY format.")
    return value


FinancialYear = Annotated[
    str, Field(pattern=r"^\d{4}-\d{2}$"), AfterValidator(_consecutive_years)
]
AssessmentYear = FinancialYear
TAN = Annotated[str, Field(pattern=r"^[A-Z]{4}[0-9]{5}[A-Z]$")]
Quarter = Literal["Q1", "Q2", "Q3", "Q4"]
NonEmptyText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]


class FindingSeverity(StrEnum):
    MATCH = "match"
    MISMATCH = "mismatch"
    MISSING_SOURCE = "missing_source"
    NOT_COMPARABLE = "not_comparable"


class Form16Data(FrozenModel):
    """Extracted Form 16 Part A/B summary for one salaried taxpayer."""

    financial_year: FinancialYear
    assessment_year: AssessmentYear
    employer_name: NonEmptyText
    employer_tan: TAN
    employee_pan_masked: Annotated[str, Field(min_length=4, max_length=20)]
    subject_pan: SecretStr | None = Field(default=None, exclude=True, repr=False)
    gross_salary: Amount
    standard_deduction: Amount = Decimal("0.00")
    chapter_via_deductions: Amount = Decimal("0.00")
    declared_other_income: Amount | None = None
    tds_deducted: Amount


class AISData(FrozenModel):
    """Normalized Annual Information Statement (AIS) / Form 26AS summary."""

    financial_year: FinancialYear
    taxpayer_pan_masked: Annotated[str, Field(min_length=4, max_length=20)]
    subject_pan: SecretStr | None = Field(default=None, exclude=True, repr=False)
    salary_reported: Amount | None = None
    salary_tds_reported: Amount | None = None
    savings_interest: Amount | None = None
    fd_interest: Amount | None = None
    interest_tds_reported: Amount | None = None
    dividend_income: Amount | None = None


class BankInterestSummary(FrozenModel):
    """Bank interest certificate or annual summary for AIS reconciliation."""

    financial_year: FinancialYear
    bank_name: NonEmptyText
    account_masked: Annotated[str, Field(min_length=4, max_length=32)]
    subject_pan: SecretStr | None = Field(default=None, exclude=True, repr=False)
    savings_interest: Amount | None = None
    fd_interest: Amount | None = None
    tds_deducted: Amount | None = None


class SalaryTdsRow(FrozenModel):
    """Normalized salary TDS row used by Form 24Q and Form 16 cross-checks."""

    employee_code: NonEmptyText
    employee_name: NonEmptyText
    gross_salary: Amount
    tds_deducted: Amount
    financial_year: FinancialYear | None = None
    quarter: Quarter | None = None
    employer_tan: TAN | None = None
    subject_pan: SecretStr | None = Field(default=None, exclude=True, repr=False)


class ReconciliationFinding(FrozenModel):
    """Single deterministic check between two statutory or financial sources."""

    code: NonEmptyText
    label: NonEmptyText
    severity: FindingSeverity
    source_a_name: NonEmptyText
    source_a_amount: Decimal | None
    source_b_name: NonEmptyText
    source_b_amount: Decimal | None
    delta: Decimal | None
    detail: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class ReconciliationReport(FrozenModel):
    """Deterministic Form 16 / AIS / Bank interest reconciliation report."""

    financial_year: FinancialYear
    release_status: Literal["draft"] = "draft"
    client_label: NonEmptyText
    findings: tuple[ReconciliationFinding, ...]
    mismatch_count: Annotated[int, Field(ge=0)]
    missing_source_count: Annotated[int, Field(ge=0)]
    not_comparable_count: Annotated[int, Field(ge=0)] = 0
    total_unreconciled_amount: Amount
