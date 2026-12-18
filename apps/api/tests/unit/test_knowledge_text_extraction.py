from src.modules.knowledge.extraction import (
    extract_knowledge_document,
    extract_knowledge_text,
)


def test_extract_markdown_and_plain_text():
    result = extract_knowledge_document("law.md", b"# Section 1\\nApplicable provision")
    assert "Section 1" in result.full_text
    assert "Applicable provision" in result.full_text


def test_extract_html_ignores_script_and_style_content():
    result = extract_knowledge_text(
        "law.html",
        b"<html><style>hidden css</style><body>Visible law<script>secret()</script></body></html>",
    )
    assert "Visible law" in result.full_text
    assert "hidden css" not in result.full_text
    assert "secret()" not in result.full_text


def test_json_is_validated_and_extracted():
    result = extract_knowledge_text("law.json", b'{"section": "80C"}')
    assert '"80C"' in result.full_text


def test_invalid_json_is_rejected():
    try:
        extract_knowledge_text("law.json", b'{"section":')
    except ValueError as exc:
        assert "Invalid JSON" in str(exc)
    else:
        raise AssertionError("Expected invalid JSON to be rejected")


def test_xml_is_parsed_without_markup():
    result = extract_knowledge_text("law.xml", b"<law><section>Section 80C</section></law>")
    assert result.full_text == "Section 80C"


def test_invalid_xml_is_rejected():
    try:
        extract_knowledge_text("law.xml", b"<law>")
    except ValueError as exc:
        assert "Invalid XML" in str(exc)
    else:
        raise AssertionError("Expected invalid XML to be rejected")
