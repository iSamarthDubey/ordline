"""Structure-aware chunker for statutory markdown docs and client episodic memory cards."""

import re

from src.modules.rag.protocols import RagChunkInput

_HEADING_RE = re.compile(r"^(#{1,4})\s+(.+?)\s*$")
_FRONTMATTER_RE = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n?", re.DOTALL)


def _extract_frontmatter(text: str) -> tuple[dict[str, str], str]:
    """Strip leading YAML frontmatter and extract scalar metadata fields."""
    match = _FRONTMATTER_RE.match(text)
    if not match:
        return {}, text
    meta: dict[str, str] = {}
    for raw_line in match.group(1).splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or ":" not in line:
            continue
        key, _, val = line.partition(":")
        k = key.strip()
        v = val.strip().strip('"').strip("'")
        if k and v:
            meta[k] = v
    return meta, text[match.end() :].strip()


def _split_preserving_tables(body: str, max_chars: int) -> list[str]:
    """Split oversized section bodies at paragraph boundaries without tearing Markdown tables."""
    if len(body) <= max_chars:
        return [body]

    blocks: list[str] = []
    current_lines: list[str] = []
    in_table = False

    for line in body.splitlines():
        stripped = line.strip()
        is_table_line = stripped.startswith("|") and "|" in stripped[1:]
        if not stripped and not in_table and current_lines:
            blocks.append("\n".join(current_lines).strip())
            current_lines = []
            continue
        if in_table and not is_table_line:
            in_table = False
            blocks.append("\n".join(current_lines).strip())
            current_lines = []
            if not stripped:
                continue
        if is_table_line:
            if not in_table and current_lines:
                blocks.append("\n".join(current_lines).strip())
                current_lines = []
            in_table = True
        current_lines.append(line)

    if current_lines:
        blocks.append("\n".join(current_lines).strip())

    grouped: list[str] = []
    buf: list[str] = []
    buf_len = 0
    for block in blocks:
        if not block:
            continue
        add_len = len(block) + (2 if buf else 0)
        if buf and buf_len + add_len > max_chars:
            grouped.append("\n\n".join(buf))
            buf = [block]
            buf_len = len(block)
        else:
            buf.append(block)
            buf_len += add_len
    if buf:
        grouped.append("\n\n".join(buf))
    return grouped


def chunk_markdown_document(
    *,
    source_name: str,
    markdown_text: str,
    act_name: str,
    max_chars: int = 1200,
) -> list[RagChunkInput]:
    """Chunk statutory or compliance markdown by heading hierarchy while keeping tables intact."""
    if max_chars < 200:
        raise ValueError("max_chars must be at least 200 characters.")
    text = markdown_text.strip()
    if not text:
        return []
    frontmatter, text = _extract_frontmatter(text)
    if not text:
        return []

    heading_stack: list[tuple[int, str]] = []
    sections: list[tuple[str, str]] = []
    current_lines: list[str] = []

    def _current_header() -> str:
        titles = [title for _, title in heading_stack]
        if titles:
            return f"{act_name.strip()} | {' > '.join(titles)}"
        return f"{act_name.strip()} | Overview"

    for line in text.splitlines():
        match = _HEADING_RE.match(line)
        if match:
            body = "\n".join(current_lines).strip()
            if body:
                sections.append((_current_header(), body))
            current_lines = []
            level = len(match.group(1))
            title = match.group(2).strip()
            while heading_stack and heading_stack[-1][0] >= level:
                heading_stack.pop()
            heading_stack.append((level, title))
        else:
            current_lines.append(line)

    tail = "\n".join(current_lines).strip()
    if tail:
        sections.append((_current_header(), tail))

    chunks: list[RagChunkInput] = []
    idx = 0
    for header, body in sections:
        for part in _split_preserving_tables(body, max_chars):
            chunks.append(
                RagChunkInput(
                    scope="statutory_law",
                    client_id=None,
                    source_name=source_name.strip(),
                    context_header=header[:300],
                    content=part,
                    metadata={**frontmatter, "act": act_name.strip(), "chunk_index": idx},
                )
            )
            idx += 1
    return chunks


def build_client_mapping_chunk(
    *,
    client_id: int,
    vendor_name: str,
    narration_pattern: str,
    tally_ledger: str,
    gst_treatment: str,
    tds_section: str = "None",
    source_name: str = "confirmed_voucher_mapping",
    notes: str | None = None,
) -> RagChunkInput:
    """Create a deterministic Structured Semantic Card for Client Episodic Memory."""
    lines = [
        f"Vendor: {vendor_name.strip()}",
        f"Narration Pattern: {narration_pattern.strip()}",
        f"Tally Ledger: {tally_ledger.strip()}",
        f"GST Treatment: {gst_treatment.strip()}",
        f"TDS Section: {tds_section.strip()}",
    ]
    if notes and notes.strip():
        lines.append(f"Notes: {notes.strip()}")
    return RagChunkInput(
        scope="client_memory",
        client_id=client_id,
        source_name=source_name,
        context_header=f"Client {client_id} | Tally Mapping | {tally_ledger.strip()}"[:300],
        content="\n".join(lines),
        metadata={
            "vendor_name": vendor_name.strip(),
            "tally_ledger": tally_ledger.strip(),
            "gst_treatment": gst_treatment.strip(),
            "tds_section": tds_section.strip(),
        },
    )
