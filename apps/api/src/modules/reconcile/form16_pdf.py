"""Deterministic Form 16 Part-B draft PDF generator using reportlab."""

import io
from decimal import Decimal

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from src.modules.reconcile.statutory_docs import Form16Data


def generate_form16_part_b_pdf(
    form16: Form16Data,
    *,
    employee_name: str,
    computed_tax: Decimal | None = None,
) -> bytes:
    """Render a Form 16 Part-B draft PDF summary for CA review."""
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, 790, "FORM 16 - PART B (DRAFT FOR CA REVIEW)")

    c.setFont("Helvetica", 10)
    other_income = form16.declared_other_income or Decimal("0.00")
    net_salary = max(form16.gross_salary - form16.standard_deduction, Decimal("0.00"))
    taxable_income = max(net_salary + other_income - form16.chapter_via_deductions, Decimal("0.00"))

    lines = [
        f"Financial Year: {form16.financial_year}    Assessment Year: {form16.assessment_year}",
        f"Employer: {form16.employer_name} (TAN: {form16.employer_tan})",
        f"Employee: {employee_name} (PAN: {form16.employee_pan_masked})",
        "-" * 80,
        f"1. Gross Salary (Section 17): INR {form16.gross_salary:,.2f}",
        f"2. Less: Standard Deduction u/s 16(ia): INR {form16.standard_deduction:,.2f}",
        f"3. Income Chargeable under Salaries: INR {net_salary:,.2f}",
        f"4. Add: Other Income Reported: INR {other_income:,.2f}",
        f"5. Less: Chapter VI-A Deductions: INR {form16.chapter_via_deductions:,.2f}",
        f"6. Total Taxable Income: INR {taxable_income:,.2f}",
        f"7. Total TDS Deducted: INR {form16.tds_deducted:,.2f}",
    ]
    if computed_tax is not None:
        balance = (computed_tax - form16.tds_deducted).quantize(Decimal("0.01"))
        lines.append(f"8. Estimated Tax Liability: INR {computed_tax:,.2f}")
        lines.append(f"9. Net Tax Payable / (Refundable): INR {balance:,.2f}")

    y = 755
    for line in lines:
        c.drawString(50, y, line)
        y -= 20

    c.showPage()
    c.save()
    return buf.getvalue()
