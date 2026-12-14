"""Unit tests for Double-Entry TallyVouchers and TallyPrime XML serialization."""

import xml.etree.ElementTree as ET
from decimal import Decimal
from uuid import UUID

import pytest

from src.modules.accounting.engine import (
    TallyVoucher,
    TallyVoucherLine,
    export_tally_ledger_xml,
    export_tally_voucher_batch_xml,
)


def test_tally_voucher_rejects_unbalanced_lines() -> None:
    with pytest.raises(ValueError, match="must equal credits"):
        TallyVoucher(
            guid=UUID("11111111-1111-1111-1111-111111111111"),
            voucher_date="20260405",
            voucher_type="Payment",
            reference="UTR-123",
            narration="Cloud Hosting",
            lines=(
                TallyVoucherLine(
                    ledger_name="Cloud Hosting", is_debit=True, amount=Decimal("1000.00")
                ),
                TallyVoucherLine(
                    ledger_name="HDFC Bank", is_debit=False, amount=Decimal("900.00")
                ),
            ),
        )


def test_export_tally_voucher_batch_xml_contains_guid_and_signed_amounts() -> None:
    vch = TallyVoucher(
        guid=UUID("22222222-2222-2222-2222-222222222222"),
        voucher_date="20260405",
        voucher_type="Payment",
        reference="UPI-4192",
        narration="Paid Zomato Media",
        lines=(
            TallyVoucherLine(
                ledger_name="Staff Welfare", is_debit=True, amount=Decimal("1250.50")
            ),
            TallyVoucherLine(
                ledger_name="HDFC Bank", is_debit=False, amount=Decimal("1250.50")
            ),
        ),
    )
    xml_str = export_tally_voucher_batch_xml(company_name="Acme Traders", vouchers=[vch])
    root = ET.fromstring(xml_str)
    assert root.findtext(".//SVCURRENTCOMPANY") == "Acme Traders"
    assert root.findtext(".//VOUCHER/GUID") == "22222222-2222-2222-2222-222222222222"
    entries = root.findall(".//ALLLEDGERENTRIES.LIST")
    assert len(entries) == 2
    assert entries[0].findtext("LEDGERNAME") == "Staff Welfare"
    assert entries[0].findtext("ISDEEMEDPOSITIVE") == "Yes"
    assert entries[0].findtext("AMOUNT") == "-1250.50"
    assert entries[1].findtext("LEDGERNAME") == "HDFC Bank"
    assert entries[1].findtext("ISDEEMEDPOSITIVE") == "No"
    assert entries[1].findtext("AMOUNT") == "1250.50"


def test_export_tally_ledger_xml_sets_gstin_when_provided() -> None:
    xml_str = export_tally_ledger_xml(
        company_name="Acme Traders",
        ledger_name="AWS India Pvt Ltd",
        parent_group="Sundry Creditors",
        gstin="27AAACA1234A1Z5",
    )
    root = ET.fromstring(xml_str)
    assert root.findtext(".//LEDGER/NAME") == "AWS India Pvt Ltd"
    assert root.findtext(".//LEDGER/PARTYGSTIN") == "27AAACA1234A1Z5"
