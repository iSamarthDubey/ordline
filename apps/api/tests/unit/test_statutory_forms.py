"""Unit tests for GSTR-3B, Form 24Q, Challan 281, Form 3CD, AIS recon, ITR, and Form 16 PDF."""

import json
from decimal import Decimal

import pytest
from pydantic import SecretStr

from src.main import app
from src.modules.reconcile.ais_reconcile import parse_ais_json, reconcile_client_records
from src.modules.reconcile.challan_281 import Challan281Input, build_challan_281
from src.modules.reconcile.engine import GSTInvoiceRecord
from src.modules.reconcile.form16_pdf import generate_form16_part_b_pdf
from src.modules.reconcile.gst_returns import OutwardSupplyRecord, build_gstr3b_summary
from src.modules.reconcile.itr_export import build_itr_draft_json
from src.modules.reconcile.statutory_docs import (
    BankInterestSummary,
    FindingSeverity,
    Form16Data,
    SalaryTdsRow,
)
from src.modules.reconcile.tax_audit import ExpenseAuditEntry, evaluate_tax_audit_flags
from src.modules.reconcile.tds_24q import build_tds_24q_preview


def test_gstr3b_summary_nets_outward_against_itc() -> None:
    outward = [
        OutwardSupplyRecord(
            invoice_number="SALE-1",
            taxable_value=Decimal("100000.00"),
            cgst=Decimal("9000.00"),
            sgst=Decimal("9000.00"),
        )
    ]
    itc = [
        GSTInvoiceRecord(
            supplier_gstin="29ABCDE1234F1Z5",
            recipient_gstin="27AABCU9603R1ZM",
            return_period="2026-04",
            invoice_number="PUR-1",
            taxable_value=Decimal("50000.00"),
            cgst=Decimal("4500.00"),
            sgst=Decimal("4500.00"),
        )
    ]
    summary = build_gstr3b_summary(
        gstin="27AABCU9603R1ZM",
        return_period="2026-04",
        outward_supplies=outward,
        eligible_itc_invoices=itc,
    )
    assert summary.net_cash_cgst == Decimal("4500.00")
    assert summary.net_cash_sgst == Decimal("4500.00")
    assert summary.total_net_cash_payable == Decimal("9000.00")


def test_tds_24q_preview_and_challan_281_sec_288b() -> None:
    rows = [
        SalaryTdsRow(
            employee_code="EMP02",
            employee_name="Riya",
            gross_salary=Decimal("300000.00"),
            tds_deducted=Decimal("15000.00"),
            financial_year="2025-26",
            quarter="Q4",
            employer_tan="MUMX12345A",
        ),
        SalaryTdsRow(
            employee_code="EMP01",
            employee_name="Aarav",
            gross_salary=Decimal("450000.00"),
            tds_deducted=Decimal("30000.00"),
            financial_year="2025-26",
            quarter="Q4",
            employer_tan="MUMX12345A",
        ),
    ]
    preview = build_tds_24q_preview(
        financial_year="2025-26", quarter="Q4", employer_tan="MUMX12345A", salary_rows=rows
    )
    assert preview.deductee_count == 2
    assert preview.total_gross_salary == Decimal("750000.00")
    assert preview.total_tds_deducted == Decimal("45000.00")
    assert preview.deductees[0].employee_code == "EMP01"

    with pytest.raises(ValueError, match="year, quarter, and TAN"):
        build_tds_24q_preview(
            financial_year="2025-26", quarter="Q1", employer_tan="MUMX12345A", salary_rows=rows
        )

    challan = build_challan_281(
        Challan281Input(
            deductor_tan="MUMX12345A",
            assessment_year="2026-27",
            major_head="0021",
            section_code="194J",
            tds_amount=Decimal("4516.00"),
        )
    )
    assert challan.raw_total == Decimal("4516.00")
    assert challan.total_payable_288b == Decimal("4520.00")


def test_tax_audit_form_3cd_catches_40a3_43bh_and_17_5() -> None:
    summary = evaluate_tax_audit_flags(
        financial_year="2025-26",
        client_label="Acme Pvt Ltd",
        entries=[
            ExpenseAuditEntry(
                voucher_ref="V-1",
                vendor_name="Local Cash",
                amount=Decimal("18000.00"),
                payment_mode="cash",
            ),
            ExpenseAuditEntry(
                voucher_ref="V-2",
                vendor_name="Micro MSME",
                amount=Decimal("60000.00"),
                is_msme_micro_or_small=True,
                has_written_msme_agreement=False,
                days_outstanding=25,
            ),
            ExpenseAuditEntry(
                voucher_ref="V-3",
                vendor_name="Staff Lunch",
                amount=Decimal("5000.00"),
                gst_itc_claimed=Decimal("900.00"),
                blocked_itc_category="food_and_beverage",
            ),
        ],
    )
    assert summary.flag_count == 3
    assert summary.disallowed_40a3_total == Decimal("18000.00")
    assert summary.disallowed_43bh_total == Decimal("60000.00")
    assert summary.blocked_itc_17_5_total == Decimal("900.00")


def test_parse_ais_flat_and_nested_portal_json_plus_recon_itr_and_form16_pdf() -> None:
    nested_portal_ais = {
        "header": {"pan": "ABCDE1234F", "financialYear": "2025-2026"},
        "aisDetails": [
            {"infoCode": "TDS-192", "reportedAmount": 1200000, "tdsDeducted": 85000},
            {"infoCode": "SFT-016", "reportedAmount": 12500, "tdsDeducted": 0},
            {"infoCode": "194A", "reportedAmount": 40000, "tdsDeducted": 4000},
            {"infoCode": "SFT-017", "reportedAmount": 5000, "tdsDeducted": 500},
        ],
    }
    ais = parse_ais_json(json.dumps(nested_portal_ais))
    assert ais.financial_year == "2025-26"
    assert ais.taxpayer_pan_masked == "XXXXX1234F"
    assert ais.salary_reported == Decimal("1200000.00")
    assert ais.savings_interest == Decimal("12500.00")
    assert ais.fd_interest == Decimal("40000.00")
    assert ais.dividend_income == Decimal("5000.00")
    assert ais.interest_tds_reported == Decimal("4500.00")

    form16 = Form16Data(
        financial_year="2025-26",
        assessment_year="2026-27",
        employer_name="Acme Corp",
        employer_tan="MUMX12345A",
        employee_pan_masked="XXXXX1234F",
        subject_pan=SecretStr("ABCDE1234F"),
        gross_salary=Decimal("1190000.00"),
        standard_deduction=Decimal("75000.00"),
        chapter_via_deductions=Decimal("150000.00"),
        tds_deducted=Decimal("85000.00"),
    )
    bank = BankInterestSummary(
        financial_year="2025-26",
        bank_name="HDFC",
        account_masked="XXXX1234",
        subject_pan=SecretStr("ABCDE1234F"),
        savings_interest=Decimal("12500.00"),
        fd_interest=Decimal("40000.00"),
        tds_deducted=Decimal("4000.00"),
    )
    recon = reconcile_client_records(
        financial_year="2025-26",
        client_label="Rohan",
        form16=form16,
        ais=ais,
        bank_summaries=[bank],
    )
    assert recon.mismatch_count == 2
    assert any(
        f.code == "salary.gross.form16_vs_ais" and f.severity == FindingSeverity.MISMATCH
        for f in recon.findings
    )

    itr_new = build_itr_draft_json(form16=form16, ais=ais, regime="new")
    assert itr_new.chapter_via_deductions == Decimal("0.00")
    assert itr_new.income_from_other_sources == Decimal("57500.00")
    assert itr_new.total_tds_credit == Decimal("89500.00")

    itr_old = build_itr_draft_json(form16=form16, ais=ais, regime="old")
    assert itr_old.chapter_via_deductions == Decimal("150000.00")

    pdf_bytes = generate_form16_part_b_pdf(
        form16, employee_name="Rohan", computed_tax=Decimal("90000.00")
    )
    assert pdf_bytes.startswith(b"%PDF-")

    paths = set(app.openapi()["paths"].keys())
    expected_new = {
        "/api/v1/reconcile/gstr-3b",
        "/api/v1/reconcile/tds-24q",
        "/api/v1/reconcile/challan-281",
        "/api/v1/reconcile/tax-audit",
        "/api/v1/reconcile/parse-ais-json",
        "/api/v1/reconcile/ais-form16",
        "/api/v1/reconcile/itr-draft",
        "/api/v1/reconcile/form16-pdf",
    }
    assert expected_new.issubset(paths)
