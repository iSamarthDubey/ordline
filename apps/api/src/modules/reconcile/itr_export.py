"""Pure deterministic ITR-1 / ITR-4 draft JSON schema builder for CA review."""

from decimal import Decimal
from typing import Literal

from src.core.evidence import Amount, FrozenModel, canonical_digest
from src.modules.reconcile.statutory_docs import (
    AISData,
    AssessmentYear,
    FinancialYear,
    Form16Data,
)


class ITRDraftDocument(FrozenModel):
    schema_version: str = "itr1_draft_v1"
    draft_for_ca_review: bool = True
    itr_form: Literal["ITR-1", "ITR-4"] = "ITR-1"
    regime: Literal["new", "old"]
    financial_year: FinancialYear
    assessment_year: AssessmentYear
    taxpayer_pan_masked: str
    gross_salary: Amount
    standard_deduction: Amount
    income_from_other_sources: Amount
    chapter_via_deductions: Amount
    total_taxable_income: Amount
    total_tds_credit: Amount
    basis_digest: str


def build_itr_draft_json(
    *,
    form16: Form16Data,
    ais: AISData | None = None,
    regime: Literal["new", "old"] = "new",
    itr_form: Literal["ITR-1", "ITR-4"] = "ITR-1",
) -> ITRDraftDocument:
    """Assemble a deterministic ITR-1/ITR-4 draft JSON payload from Form 16 + AIS."""
    other_income = form16.declared_other_income or Decimal("0.00")
    tds_credit = form16.tds_deducted
    if ais is not None:
        ais_interest = (
            (ais.savings_interest or Decimal("0.00"))
            + (ais.fd_interest or Decimal("0.00"))
            + (ais.dividend_income or Decimal("0.00"))
        )
        other_income = max(other_income, ais_interest)
        tds_credit = (tds_credit + (ais.interest_tds_reported or Decimal("0.00"))).quantize(
            Decimal("0.01")
        )

    chapter_via = Decimal("0.00") if regime == "new" else form16.chapter_via_deductions
    net_salary = max(form16.gross_salary - form16.standard_deduction, Decimal("0.00"))
    total_income = max(net_salary + other_income - chapter_via, Decimal("0.00")).quantize(
        Decimal("0.01")
    )

    digest = canonical_digest(
        (
            "itr1_draft_v1",
            itr_form,
            regime,
            form16.financial_year,
            form16.assessment_year,
            form16.employee_pan_masked,
            str(total_income),
            str(tds_credit),
        )
    )
    return ITRDraftDocument(
        itr_form=itr_form,
        regime=regime,
        financial_year=form16.financial_year,
        assessment_year=form16.assessment_year,
        taxpayer_pan_masked=form16.employee_pan_masked,
        gross_salary=form16.gross_salary,
        standard_deduction=form16.standard_deduction,
        income_from_other_sources=other_income.quantize(Decimal("0.01")),
        chapter_via_deductions=chapter_via,
        total_taxable_income=total_income,
        total_tds_credit=tds_credit,
        basis_digest=digest,
    )
