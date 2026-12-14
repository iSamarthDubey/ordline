"""Deterministic Double-Entry Vouchers and TallyPrime XML Builders (Idempotent via GUID)."""

import xml.etree.ElementTree as ET
from collections.abc import Sequence
from decimal import Decimal
from typing import Literal
from uuid import UUID, uuid5

from pydantic import Field, model_validator

from src.core.evidence import Amount, FrozenModel
from src.modules.reconcile.engine import GSTInvoiceRecord

_VOUCHER_NAMESPACE = UUID("8b7d4c4e-9a4a-4e20-b6f2-2f0f153e1101")
VoucherType = Literal["Payment", "Receipt", "Contra", "Journal", "Purchase", "Sales"]


def _sub(parent: ET.Element, tag: str, text: str | None = None) -> ET.Element:
    elem = ET.SubElement(parent, tag)
    if text is not None:
        elem.text = text
    return elem


class TallyVoucherLine(FrozenModel):
    """Single debit or credit ledger line within a Tally voucher."""

    ledger_name: str = Field(min_length=1, max_length=200)
    is_debit: bool
    amount: Amount = Field(gt=0)


class TallyVoucher(FrozenModel):
    """Balanced double-entry voucher ready for TallyPrime XML import."""

    guid: UUID
    voucher_date: str = Field(pattern=r"^[0-9]{8}$")  # YYYYMMDD format required by Tally XML
    voucher_type: VoucherType
    reference: str = Field(min_length=1, max_length=120)
    narration: str = Field(min_length=1, max_length=500)
    lines: tuple[TallyVoucherLine, ...] = Field(min_length=2)

    @model_validator(mode="after")
    def _must_balance(self) -> "TallyVoucher":
        debits = sum((line.amount for line in self.lines if line.is_debit), Decimal("0.00"))
        credits = sum((line.amount for line in self.lines if not line.is_debit), Decimal("0.00"))
        if debits != credits or debits <= Decimal("0.00"):
            raise ValueError(
                f"Voucher debits ({debits}) must equal credits ({credits}) and exceed 0."
            )
        return self


def export_tally_ledger_xml(
    *,
    company_name: str,
    ledger_name: str,
    parent_group: str = "Sundry Creditors",
    gstin: str | None = None,
) -> str:
    """Build TallyPrime XML to create a single ledger master."""
    envelope = ET.Element("ENVELOPE")
    header = _sub(envelope, "HEADER")
    _sub(header, "TALLYREQUEST", "Import Data")

    body = _sub(envelope, "BODY")
    import_data = _sub(body, "IMPORTDATA")
    req_desc = _sub(import_data, "REQUESTDESC")
    _sub(req_desc, "REPORTNAME", "All Masters")
    static_vars = _sub(req_desc, "STATICVARIABLES")
    _sub(static_vars, "SVCURRENTCOMPANY", company_name)

    req_data = _sub(import_data, "REQUESTDATA")
    tally_msg = _sub(req_data, "TALLYMESSAGE")
    tally_msg.set("xmlns:UDF", "TallyUDF")
    ledger = _sub(tally_msg, "LEDGER")
    ledger.set("NAME", ledger_name)
    ledger.set("ACTION", "Create")
    _sub(ledger, "NAME", ledger_name)
    _sub(ledger, "PARENT", parent_group)
    if gstin:
        _sub(ledger, "PARTYGSTIN", gstin)

    return ET.tostring(envelope, encoding="unicode", xml_declaration=True)


def _append_voucher_node(parent: ET.Element, voucher: TallyVoucher) -> None:
    tally_msg = _sub(parent, "TALLYMESSAGE")
    tally_msg.set("xmlns:UDF", "TallyUDF")

    vch = _sub(tally_msg, "VOUCHER")
    vch.set("VCHTYPE", voucher.voucher_type)
    vch.set("ACTION", "Create")
    _sub(vch, "GUID", str(voucher.guid))
    _sub(vch, "DATE", voucher.voucher_date)
    _sub(vch, "VOUCHERTYPENAME", voucher.voucher_type)
    _sub(vch, "REFERENCE", voucher.reference)
    _sub(vch, "NARRATION", voucher.narration)

    for line in voucher.lines:
        entry = _sub(vch, "ALLLEDGERENTRIES.LIST")
        _sub(entry, "LEDGERNAME", line.ledger_name)
        _sub(entry, "ISDEEMEDPOSITIVE", "Yes" if line.is_debit else "No")
        signed_amount = -line.amount if line.is_debit else line.amount
        _sub(entry, "AMOUNT", f"{signed_amount:.2f}")


def export_tally_voucher_batch_xml(
    *,
    company_name: str,
    vouchers: Sequence[TallyVoucher],
) -> str:
    """Build a single TallyPrime XML import envelope for one or more balanced vouchers."""
    if not vouchers:
        raise ValueError("Provide at least one balanced voucher to export.")
    envelope = ET.Element("ENVELOPE")
    header = _sub(envelope, "HEADER")
    _sub(header, "TALLYREQUEST", "Import Data")

    body = _sub(envelope, "BODY")
    import_data = _sub(body, "IMPORTDATA")
    req_desc = _sub(import_data, "REQUESTDESC")
    _sub(req_desc, "REPORTNAME", "Vouchers")
    static_vars = _sub(req_desc, "STATICVARIABLES")
    _sub(static_vars, "SVCURRENTCOMPANY", company_name)

    req_data = _sub(import_data, "REQUESTDATA")
    for voucher in vouchers:
        _append_voucher_node(req_data, voucher)

    return ET.tostring(envelope, encoding="unicode", xml_declaration=True)


def build_purchase_invoice_voucher(
    *,
    voucher_date: str,
    supplier_ledger: str,
    expense_ledger: str,
    invoice: GSTInvoiceRecord,
    igst_ledger: str = "Input IGST",
    cgst_ledger: str = "Input CGST",
    sgst_ledger: str = "Input SGST",
    guid: UUID | None = None,
) -> TallyVoucher:
    """Convert a verified GSTInvoiceRecord into a balanced TallyPrime Purchase voucher."""
    gross_total = (invoice.taxable_value + invoice.total_tax).quantize(Decimal("0.01"))
    lines: list[TallyVoucherLine] = [
        TallyVoucherLine(ledger_name=expense_ledger, is_debit=True, amount=invoice.taxable_value)
    ]
    if invoice.igst > Decimal("0.00"):
        lines.append(TallyVoucherLine(ledger_name=igst_ledger, is_debit=True, amount=invoice.igst))
    if invoice.cgst > Decimal("0.00"):
        lines.append(TallyVoucherLine(ledger_name=cgst_ledger, is_debit=True, amount=invoice.cgst))
    if invoice.sgst > Decimal("0.00"):
        lines.append(TallyVoucherLine(ledger_name=sgst_ledger, is_debit=True, amount=invoice.sgst))
    lines.append(
        TallyVoucherLine(ledger_name=supplier_ledger, is_debit=False, amount=gross_total)
    )
    resolved_guid = guid or uuid5(
        _VOUCHER_NAMESPACE,
        f"purchase:{invoice.recipient_gstin}:{invoice.supplier_gstin}:{invoice.invoice_number}",
    )
    return TallyVoucher(
        guid=resolved_guid,
        voucher_date=voucher_date,
        voucher_type="Purchase",
        reference=invoice.invoice_number,
        narration=f"Purchase invoice {invoice.invoice_number} from {invoice.supplier_gstin}",
        lines=tuple(lines),
    )


def build_bank_entry_voucher(
    *,
    client_id: int,
    row_no: int,
    txn_date,
    narration: str,
    reference: str,
    bank_ledger: str,
    counterparty_ledger: str,
    debit: Decimal,
    credit: Decimal,
    guid: UUID | None = None,
) -> TallyVoucher:
    """Convert one verified bank statement row into a balanced Payment or Receipt voucher."""
    if debit > Decimal("0.00") and credit == Decimal("0.00"):
        voucher_type: VoucherType = "Payment"
        lines = (
            TallyVoucherLine(ledger_name=counterparty_ledger, is_debit=True, amount=debit),
            TallyVoucherLine(ledger_name=bank_ledger, is_debit=False, amount=debit),
        )
        amount_key = str(debit)
    elif credit > Decimal("0.00") and debit == Decimal("0.00"):
        voucher_type = "Receipt"
        lines = (
            TallyVoucherLine(ledger_name=bank_ledger, is_debit=True, amount=credit),
            TallyVoucherLine(ledger_name=counterparty_ledger, is_debit=False, amount=credit),
        )
        amount_key = str(credit)
    else:
        raise ValueError("Bank row must have exactly one positive side (debit or credit).")

    resolved_guid = guid or uuid5(
        _VOUCHER_NAMESPACE,
        f"bank:{client_id}:{txn_date.isoformat()}:{row_no}:{reference}:{amount_key}",
    )
    return TallyVoucher(
        guid=resolved_guid,
        voucher_date=txn_date.strftime("%Y%m%d"),
        voucher_type=voucher_type,
        reference=reference,
        narration=narration,
        lines=lines,
    )
