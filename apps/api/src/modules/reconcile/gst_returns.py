"""Pure deterministic GSTR-1 / GSTR-3B outward tax and net ITC summary builder."""

from collections.abc import Sequence
from decimal import Decimal

from pydantic import Field

from src.core.evidence import Amount, FrozenModel, canonical_digest
from src.modules.reconcile.engine import GSTIN, GSTInvoiceRecord, ReturnPeriod
from src.modules.reconcile.statutory_docs import NonEmptyText


class OutwardSupplyRecord(FrozenModel):
    invoice_number: NonEmptyText
    taxable_value: Amount
    igst: Amount = Decimal("0.00")
    cgst: Amount = Decimal("0.00")
    sgst: Amount = Decimal("0.00")


class GSTR3BSummary(FrozenModel):
    gstin: GSTIN
    return_period: ReturnPeriod
    outward_invoice_count: int = Field(ge=0)
    outward_taxable_value: Amount
    outward_igst: Amount
    outward_cgst: Amount
    outward_sgst: Amount
    eligible_itc_igst: Amount
    eligible_itc_cgst: Amount
    eligible_itc_sgst: Amount
    net_cash_igst: Amount
    net_cash_cgst: Amount
    net_cash_sgst: Amount
    total_net_cash_payable: Amount
    basis_digest: str


def build_gstr3b_summary(
    *,
    gstin: str,
    return_period: str,
    outward_supplies: Sequence[OutwardSupplyRecord],
    eligible_itc_invoices: Sequence[GSTInvoiceRecord],
) -> GSTR3BSummary:
    """Compute GSTR-3B outward tax liability minus eligible GSTR-2B ITC."""
    out_taxable = sum((s.taxable_value for s in outward_supplies), Decimal("0.00"))
    out_igst = sum((s.igst for s in outward_supplies), Decimal("0.00"))
    out_cgst = sum((s.cgst for s in outward_supplies), Decimal("0.00"))
    out_sgst = sum((s.sgst for s in outward_supplies), Decimal("0.00"))

    itc_igst = sum((i.igst for i in eligible_itc_invoices), Decimal("0.00"))
    itc_cgst = sum((i.cgst for i in eligible_itc_invoices), Decimal("0.00"))
    itc_sgst = sum((i.sgst for i in eligible_itc_invoices), Decimal("0.00"))

    net_igst = max(out_igst - itc_igst, Decimal("0.00")).quantize(Decimal("0.01"))
    net_cgst = max(out_cgst - itc_cgst, Decimal("0.00")).quantize(Decimal("0.01"))
    net_sgst = max(out_sgst - itc_sgst, Decimal("0.00")).quantize(Decimal("0.01"))
    total_net = (net_igst + net_cgst + net_sgst).quantize(Decimal("0.01"))

    digest = canonical_digest(
        (
            "gstr3b_summary_v1",
            gstin.upper(),
            return_period,
            str(out_taxable),
            str(out_igst + out_cgst + out_sgst),
            str(itc_igst + itc_cgst + itc_sgst),
            str(total_net),
        )
    )
    return GSTR3BSummary(
        gstin=gstin.upper(),
        return_period=return_period,
        outward_invoice_count=len(outward_supplies),
        outward_taxable_value=out_taxable.quantize(Decimal("0.01")),
        outward_igst=out_igst.quantize(Decimal("0.01")),
        outward_cgst=out_cgst.quantize(Decimal("0.01")),
        outward_sgst=out_sgst.quantize(Decimal("0.01")),
        eligible_itc_igst=itc_igst.quantize(Decimal("0.01")),
        eligible_itc_cgst=itc_cgst.quantize(Decimal("0.01")),
        eligible_itc_sgst=itc_sgst.quantize(Decimal("0.01")),
        net_cash_igst=net_igst,
        net_cash_cgst=net_cgst,
        net_cash_sgst=net_sgst,
        total_net_cash_payable=total_net,
        basis_digest=digest,
    )
