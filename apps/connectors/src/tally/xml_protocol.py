"""Pure, XXE-hardened XML request builders and response parsers for TallyPrime."""

import re
import xml.etree.ElementTree as ET
from uuid import UUID

from src.core.protocols import StrictDTO, SyncedLedger

_GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
_FORBIDDEN_XML_RE = re.compile(r"<!\s*(DOCTYPE|ENTITY)\b", re.IGNORECASE)


class TallyXMLError(ValueError):
    """Raised when Tally XML is malformed or contains disallowed DTD declarations."""


class TallyImportResponse(StrictDTO):
    created: int
    altered: int
    errors: int
    last_voucher_id: str | None = None
    line_errors: tuple[str, ...] = ()

    @property
    def is_clean_success(self) -> bool:
        return self.errors == 0 and not self.line_errors


def parse_xml_safe(xml_text: str) -> ET.Element:
    """Parse Tally XML strictly without DTD/entity expansion (XXE-safe)."""
    cleaned = xml_text.lstrip("\ufeff \t\r\n")
    if not cleaned:
        raise TallyXMLError("Empty XML response from TallyPrime.")
    if _FORBIDDEN_XML_RE.search(cleaned):
        raise TallyXMLError("Disallowed DTD/ENTITY declaration in XML response.")
    try:
        return ET.fromstring(cleaned)
    except ET.ParseError as err:
        raise TallyXMLError(f"Invalid XML from TallyPrime: {err}") from err


def _sub(parent: ET.Element, tag: str, text: str) -> ET.Element:
    el = ET.SubElement(parent, tag)
    el.text = text
    return el


def build_ledger_export_xml(*, company_name: str) -> str:
    """Build TallyPrime XML request to export all Ledger masters for one company."""
    envelope = ET.Element("ENVELOPE")
    header = ET.SubElement(envelope, "HEADER")
    _sub(header, "TALLYREQUEST", "Export Data")

    body = ET.SubElement(envelope, "BODY")
    export_data = ET.SubElement(body, "EXPORTDATA")
    req_desc = ET.SubElement(export_data, "REQUESTDESC")
    _sub(req_desc, "REPORTNAME", "List of Accounts")

    static_vars = ET.SubElement(req_desc, "STATICVARIABLES")
    _sub(static_vars, "SVEXPORTFORMAT", "$$SysName:XML")
    _sub(static_vars, "ACCOUNTTYPE", "Ledgers")
    if company_name.strip():
        _sub(static_vars, "SVCURRENTCOMPANY", company_name.strip())

    return ET.tostring(envelope, encoding="unicode", xml_declaration=True)


def build_ping_xml(*, company_name: str | None = None) -> str:
    """Build lightweight TallyPrime XML request to verify connectivity."""
    envelope = ET.Element("ENVELOPE")
    header = ET.SubElement(envelope, "HEADER")
    _sub(header, "TALLYREQUEST", "Export Data")
    body = ET.SubElement(envelope, "BODY")
    export_data = ET.SubElement(body, "EXPORTDATA")
    req_desc = ET.SubElement(export_data, "REQUESTDESC")
    _sub(req_desc, "REPORTNAME", "List of Companies")
    if company_name:
        static_vars = ET.SubElement(req_desc, "STATICVARIABLES")
        _sub(static_vars, "SVCURRENTCOMPANY", company_name.strip())
    return ET.tostring(envelope, encoding="unicode", xml_declaration=True)


def _extract_ledger_name(el: ET.Element) -> str:
    attr_name = (el.attrib.get("NAME") or "").strip()
    if attr_name:
        return attr_name
    for xpath in ("./LANGUAGENAME.LIST/NAME.LIST/NAME", "./NAME.LIST/NAME", "./NAME"):
        found = el.findtext(xpath)
        if found and found.strip():
            return found.strip()
    return ""


def _normalize_gstin(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip().upper()
    return cleaned if _GSTIN_RE.match(cleaned) else None


def parse_tally_ledgers_xml(xml_text: str) -> tuple[SyncedLedger, ...]:
    """Parse TallyPrime `List of Accounts` XML into deduplicated SyncedLedger records."""
    root = parse_xml_safe(xml_text)
    seen: set[str] = set()
    ledgers: list[SyncedLedger] = []

    for node in root.iter("LEDGER"):
        name = _extract_ledger_name(node)
        if not name or name.casefold() in seen:
            continue
        seen.add(name.casefold())

        parent = (node.findtext("./PARENT") or "Uncategorized").strip() or "Uncategorized"
        gstin = _normalize_gstin(
            node.findtext("./PARTYGSTIN") or node.findtext("./GSTIN")
        )
        tds_nature = (
            node.findtext("./TDSNATUREOFPAYMENT") or node.findtext("./TDSTYPE") or ""
        ).strip()
        tds_section = tds_nature[:20] if tds_nature and tds_nature.lower() != "undefined" else None

        ledgers.append(
            SyncedLedger(
                ledger_name=name[:200],
                parent_group=parent[:120],
                gstin=gstin,
                tds_section=tds_section,
            )
        )
    return tuple(ledgers)


def _parse_int(value: str | None) -> int:
    if not value:
        return 0
    try:
        return max(0, int(value.strip()))
    except ValueError:
        return 0


def parse_tally_import_response(xml_text: str) -> TallyImportResponse:
    """Parse TallyPrime voucher import `<RESPONSE>` summary & `<LINEERROR>` details."""
    root = parse_xml_safe(xml_text)
    resp_node = root if root.tag == "RESPONSE" else (root.find(".//RESPONSE") or root)

    created = _parse_int(resp_node.findtext("./CREATED"))
    altered = _parse_int(resp_node.findtext("./ALTERED"))
    errors = _parse_int(resp_node.findtext("./ERRORS"))
    last_vch_id = (resp_node.findtext("./LASTVCHID") or "").strip() or None
    if last_vch_id == "0":
        last_vch_id = None

    line_errors = tuple(
        err.strip()[:300]
        for err in (el.text or "" for el in root.iter("LINEERROR"))
        if err.strip()
    )
    if line_errors and errors == 0:
        errors = len(line_errors)

    return TallyImportResponse(
        created=created,
        altered=altered,
        errors=errors,
        last_voucher_id=last_vch_id,
        line_errors=line_errors,
    )


def split_voucher_batch_xml(*, batch_xml: str, company_name: str) -> list[tuple[UUID, str]]:
    """Split a multi-voucher Tally XML envelope into single-voucher envelopes keyed by GUID."""
    root = parse_xml_safe(batch_xml)
    split_envelopes: list[tuple[UUID, str]] = []

    for msg in root.iter("TALLYMESSAGE"):
        vch = msg.find("./VOUCHER")
        if vch is None:
            continue
        guid_raw = (vch.findtext("./GUID") or "").strip()
        if not guid_raw:
            continue
        guid = UUID(guid_raw)

        envelope = ET.Element("ENVELOPE")
        header = ET.SubElement(envelope, "HEADER")
        _sub(header, "TALLYREQUEST", "Import Data")

        body = ET.SubElement(envelope, "BODY")
        import_data = ET.SubElement(body, "IMPORTDATA")
        req_desc = ET.SubElement(import_data, "REQUESTDESC")
        _sub(req_desc, "REPORTNAME", "Vouchers")
        static_vars = ET.SubElement(req_desc, "STATICVARIABLES")
        _sub(static_vars, "SVCURRENTCOMPANY", company_name)

        req_data = ET.SubElement(import_data, "REQUESTDATA")
        req_data.append(msg)
        single_xml = ET.tostring(envelope, encoding="unicode", xml_declaration=True)
        split_envelopes.append((guid, single_xml))

    return split_envelopes
