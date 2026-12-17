"""Unit tests for structure-aware markdown chunking and client mapping cards."""

import pytest

from src.modules.rag.chunker import build_client_mapping_chunk, chunk_markdown_document


def test_chunk_markdown_preserves_heading_hierarchy() -> None:
    md = """# CGST Act 2017
## Section 17(5) Blocked Credits
Motor vehicles for passenger transport with seating capacity <= 13 persons are blocked.

### Food and Beverages
Outdoor catering and food expenses are blocked unless used for making outward taxable supply.
"""
    chunks = chunk_markdown_document(source_name="cgst.md", markdown_text=md, act_name="CGST Act")
    assert len(chunks) == 2
    assert chunks[0].context_header == "CGST Act | CGST Act 2017 > Section 17(5) Blocked Credits"
    assert chunks[1].context_header == (
        "CGST Act | CGST Act 2017 > Section 17(5) Blocked Credits > Food and Beverages"
    )
    assert all(c.scope == "statutory_law" and c.client_id is None for c in chunks)


def test_chunk_markdown_keeps_tables_intact() -> None:
    table_rows = "\n".join(f"| Vendor {i} | 194C | 2% |" for i in range(12))
    md = (
        "## TDS Rates\n\nIntro paragraph about TDS sections.\n\n"
        f"| Party | Sec | Rate |\n|---|---|---|\n{table_rows}\n\nClosing note."
    )
    chunks = chunk_markdown_document(
        source_name="tds.md", markdown_text=md, act_name="Income Tax Act", max_chars=220
    )
    table_chunks = [c for c in chunks if "| Party | Sec | Rate |" in c.content]
    assert len(table_chunks) == 1
    assert "| Vendor 11 | 194C | 2% |" in table_chunks[0].content


def test_chunk_markdown_rejects_small_max_chars() -> None:
    with pytest.raises(ValueError):
        chunk_markdown_document(
            source_name="a.md", markdown_text="# Title\nBody", act_name="Act", max_chars=50
        )


def test_build_client_mapping_chunk_formats_semantic_card() -> None:
    card = build_client_mapping_chunk(
        client_id=42,
        vendor_name="Amazon Web Services",
        narration_pattern="UPI/AWS CLOUD",
        tally_ledger="Cloud Hosting Expenses",
        gst_treatment="18% IGST Eligible",
        tds_section="194J",
        notes="SaaS hosting",
    )
    assert card.scope == "client_memory"
    assert card.client_id == 42
    assert "Tally Ledger: Cloud Hosting Expenses" in card.content
    assert card.metadata["tds_section"] == "194J"


def test_chunk_markdown_extracts_yaml_frontmatter() -> None:
    md = """---
act: "CGST Act, 2017"
section: "Section 17(5)"
effective_from: "2023-10-01"
source: "https://www.cbic.gov.in/"
---

# Blocked Credits
## Motor Vehicles
Passenger vehicles <= 13 seats are blocked.
"""
    chunks = chunk_markdown_document(
        source_name="SKILL.md", markdown_text=md, act_name="GST"
    )
    assert len(chunks) == 1
    assert not chunks[0].content.startswith("---")
    assert chunks[0].context_header == "GST | Blocked Credits > Motor Vehicles"
    assert chunks[0].metadata["section"] == "Section 17(5)"
    assert chunks[0].metadata["effective_from"] == "2023-10-01"
    assert chunks[0].metadata["source"] == "https://www.cbic.gov.in/"
