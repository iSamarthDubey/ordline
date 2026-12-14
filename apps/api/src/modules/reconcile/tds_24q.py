"""Pure deterministic Form 24Q quarterly salary TDS return preview."""

from collections.abc import Sequence
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import Field, TypeAdapter

from src.core.evidence import Amount, FrozenModel, canonical_digest
from src.modules.reconcile.statutory_docs import TAN, FinancialYear, Quarter, SalaryTdsRow

_fy_adapter = TypeAdapter(FinancialYear)


class TDS24QDeducteeSummary(FrozenModel):
    employee_code: str
    employee_name: str
    gross_salary: Amount
    tds_deducted: Amount


class TDS24QPreview(FrozenModel):
    financial_year: FinancialYear
    quarter: Quarter
    employer_tan: TAN
    due_date: date | None = None
    release_status: Literal["draft"] = "draft"
    deductee_count: int = Field(ge=0)
    total_gross_salary: Amount
    total_tds_deducted: Amount
    basis_digest: str
    deductees: tuple[TDS24QDeducteeSummary, ...]


def build_tds_24q_preview(
    *,
    financial_year: str,
    quarter: Quarter,
    employer_tan: str,
    salary_rows: Sequence[SalaryTdsRow],
) -> TDS24QPreview:
    """Aggregate attributed salary TDS rows for Form 24Q quarterly review."""
    _fy_adapter.validate_python(financial_year)
    if not salary_rows or len({r.employee_code for r in salary_rows}) != len(salary_rows):
        raise ValueError("Provide one source row per employee for Form 24Q preview.")
    if any(
        (r.financial_year, r.quarter, r.employer_tan) != (financial_year, quarter, employer_tan)
        for r in salary_rows
    ):
        raise ValueError("Each salary TDS row must match the requested year, quarter, and TAN.")

    ordered = sorted(salary_rows, key=lambda r: r.employee_code)
    deductees = tuple(
        TDS24QDeducteeSummary(
            employee_code=r.employee_code,
            employee_name=r.employee_name,
            gross_salary=r.gross_salary,
            tds_deducted=r.tds_deducted,
        )
        for r in ordered
    )
    total_gross = sum((d.gross_salary for d in deductees), Decimal("0.00"))
    total_tds = sum((d.tds_deducted for d in deductees), Decimal("0.00"))
    digest = canonical_digest(
        ("tds_24q_preview_v2", financial_year, quarter, employer_tan, total_gross, total_tds)
    )
    return TDS24QPreview(
        financial_year=financial_year,
        quarter=quarter,
        employer_tan=employer_tan,
        deductee_count=len(deductees),
        total_gross_salary=total_gross.quantize(Decimal("0.01")),
        total_tds_deducted=total_tds.quantize(Decimal("0.01")),
        basis_digest=digest,
        deductees=deductees,
    )
