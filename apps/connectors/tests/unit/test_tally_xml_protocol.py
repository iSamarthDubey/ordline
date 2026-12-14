"""Unit tests for pure XXE-safe TallyPrime XML request/response handling."""

from uuid import UUID

import pytest

from src.tally.xml_protocol import (
    TallyXMLError,
    build_ledger_export_xml,
    parse_tally_import_response,
    parse_tally_ledgers_xml,
    parse_xml_safe,
    split_voucher_batch_xml,
)


def test_parse_xml_safe_blocks_doctype_and_entity_xxe() -> None:
    malicious = (
        '<?xml version="1.0"?>'
        '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>'
        "<ENVELOPE><BODY>&xxe;</BODY></ENVELOPE>"
    )
    with pytest.raises(TallyXMLError, match="Disallowed DTD/ENTITY"):
        parse_xml_safe(malicious)


def test_build_and_parse_tally_ledgers_xml() -> None:
    req = build_ledger_export_xml(company_name="Acme Pvt Ltd")
    assert "List of Accounts" in req
    assert "<ACCOUNTTYPE>Ledgers</ACCOUNTTYPE>" in req
    assert "<SVCURRENTCOMPANY>Acme Pvt Ltd</SVCURRENTCOMPANY>" in req

    resp_xml = """<?xml version="1.0"?>
    <ENVELOPE>
      <BODY>
        <DATA>
          <COLLECTION>
            <LEDGER NAME="Cloud Hosting Expenses">
              <PARENT>Indirect Expenses</PARENT>
              <TDSNATUREOFPAYMENT>194C_CORP</TDSNATUREOFPAYMENT>
            </LEDGER>
            <LEDGER>
              <LANGUAGENAME.LIST>
                <NAME.LIST><NAME>AWS India Pvt Ltd</NAME></NAME.LIST>
              </LANGUAGENAME.LIST>
              <PARENT>Sundry Creditors</PARENT>
              <PARTYGSTIN>27aabcu9603r1zm</PARTYGSTIN>
            </LEDGER>
            <LEDGER NAME="cloud hosting expenses">
              <PARENT>Duplicate Should Be Skipped</PARENT>
            </LEDGER>
          </COLLECTION>
        </DATA>
      </BODY>
    </ENVELOPE>"""
    ledgers = parse_tally_ledgers_xml(resp_xml)
    assert len(ledgers) == 2
    assert ledgers[0].ledger_name == "Cloud Hosting Expenses"
    assert ledgers[0].parent_group == "Indirect Expenses"
    assert ledgers[0].tds_section == "194C_CORP"
    assert ledgers[1].ledger_name == "AWS India Pvt Ltd"
    assert ledgers[1].gstin == "27AABCU9603R1ZM"


def test_parse_tally_import_response_and_split_batch() -> None:
    ok_resp = (
        "<RESPONSE><CREATED>2</CREATED><ALTERED>0</ALTERED>"
        "<ERRORS>0</ERRORS><LASTVCHID>88</LASTVCHID></RESPONSE>"
    )
    parsed_ok = parse_tally_import_response(ok_resp)
    assert parsed_ok.is_clean_success is True
    assert parsed_ok.created == 2
    assert parsed_ok.last_voucher_id == "88"

    err_resp = (
        "<ENVELOPE><BODY><DATA><IMPORTRESULT>"
        "<CREATED>1</CREATED><ERRORS>1</ERRORS>"
        "<LINEERROR>Ledger 'Unknown Party' does not exist!</LINEERROR>"
        "</IMPORTRESULT></DATA></BODY></ENVELOPE>"
    )
    # Also ensure bare RESPONSE parsing works if wrapped differently
    resp_wrapped = (
        "<RESPONSE><CREATED>1</CREATED><ERRORS>1</ERRORS>"
        "<LINEERROR>Ledger 'Unknown Party' does not exist!</LINEERROR></RESPONSE>"
    )
    parsed_err = parse_tally_import_response(resp_wrapped)
    assert parsed_err.is_clean_success is False
    assert parsed_err.errors == 1
    assert "Unknown Party" in parsed_err.line_errors[0]
    assert parse_tally_import_response(err_resp).line_errors == parsed_err.line_errors

    g1 = UUID("11111111-1111-4111-8111-111111111111")
    g2 = UUID("22222222-2222-4222-8222-222222222222")
    batch = f"""<?xml version="1.0"?>
    <ENVELOPE>
      <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
      <BODY><IMPORTDATA><REQUESTDATA>
        <TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><GUID>{g1}</GUID></VOUCHER></TALLYMESSAGE>
        <TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><GUID>{g2}</GUID></VOUCHER></TALLYMESSAGE>
      </REQUESTDATA></IMPORTDATA></BODY>
    </ENVELOPE>"""
    singles = split_voucher_batch_xml(batch_xml=batch, company_name="Acme Pvt Ltd")
    assert [g for g, _ in singles] == [g1, g2]
    assert "<SVCURRENTCOMPANY>Acme Pvt Ltd</SVCURRENTCOMPANY>" in singles[0][1]
    assert str(g1) in singles[0][1]
    assert str(g2) not in singles[0][1]
