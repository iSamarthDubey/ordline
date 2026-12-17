"""Versioned Knowledge Pack loader (`manifest.json` + `<domain>/<topic>/SKILL.md`)."""

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from src.modules.rag.chunker import chunk_markdown_document
from src.modules.rag.engine import build_contextual_text, compute_chunk_digest
from src.modules.rag.protocols import RagChunkInput


class PackManifest(BaseModel):
    """Validated metadata contract for a statutory Knowledge Pack release."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    pack_id: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{1,63}$")
    version: str = Field(pattern=r"^[0-9]{4}\.[0-9]{2}\.[0-9]+$")
    channel: Literal["stable", "beta"] = "stable"
    embedding_model: str = Field(min_length=1, max_length=120)
    embedding_dim: int = Field(gt=0)
    min_app_version: str = Field(min_length=1, max_length=32)
    sha256: str = ""
    changelog: tuple[str, ...] = ()
    domains: tuple[str, ...] = Field(min_length=1)


class LoadedKnowledgePack(BaseModel):
    """Parsed, chunked, and digest-indexed Knowledge Pack ready for DB sync."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    manifest: PackManifest
    skill_files_count: int = Field(ge=1)
    chunks: tuple[RagChunkInput, ...]
    active_digests: tuple[str, ...]


def load_knowledge_pack(pack_dir: Path) -> LoadedKnowledgePack:
    """Load `manifest.json` and all `SKILL.md` files from a versioned pack directory."""
    manifest_path = pack_dir / "manifest.json"
    if not manifest_path.is_file():
        raise ValueError(f"Knowledge pack manifest not found: {manifest_path}")

    raw_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest = PackManifest.model_validate(raw_manifest)

    skill_files = sorted(pack_dir.rglob("SKILL.md"))
    if not skill_files:
        raise ValueError(f"No SKILL.md files found in knowledge pack '{manifest.pack_id}'.")

    chunks: list[RagChunkInput] = []
    digests: list[str] = []
    allowed_domains = set(manifest.domains)

    for skill_path in skill_files:
        rel = skill_path.relative_to(pack_dir)
        domain = rel.parts[0] if len(rel.parts) >= 2 else "general"
        if domain not in allowed_domains:
            raise ValueError(
                f"Skill '{rel.as_posix()}' uses undeclared domain '{domain}' "
                f"for pack '{manifest.pack_id}'."
            )
        source_name = f"{manifest.pack_id}/{rel.as_posix()}"
        parsed = chunk_markdown_document(
            source_name=source_name,
            markdown_text=skill_path.read_text(encoding="utf-8"),
            act_name=domain.upper(),
        )
        for item in parsed:
            tagged_meta = {
                **item.metadata,
                "pack_id": manifest.pack_id,
                "pack_version": manifest.version,
                "domain": domain,
            }
            tagged = item.model_copy(update={"metadata": tagged_meta})
            contextualized = build_contextual_text(tagged.context_header, tagged.content)
            digests.append(compute_chunk_digest("statutory_law", contextualized))
            chunks.append(tagged)

    if not chunks:
        raise ValueError(f"Knowledge pack '{manifest.pack_id}' produced zero chunks.")

    return LoadedKnowledgePack(
        manifest=manifest,
        skill_files_count=len(skill_files),
        chunks=tuple(chunks),
        active_digests=tuple(dict.fromkeys(digests)),
    )
