"""Versioned Knowledge Pack loader, pre-embedder, and idempotent DB sync."""

from __future__ import annotations

import argparse
import asyncio
import gzip
import hashlib
import json
import re
import tempfile
from pathlib import Path
from typing import TYPE_CHECKING

import httpx
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, update

from src.modules.rag.chunker import chunk_markdown_document
from src.modules.rag.engine import build_contextual_text, compute_chunk_digest, derive_scope_key
from src.modules.rag.models import RagKnowledgeChunk
from src.modules.rag.protocols import EmbeddingProvider, RagChunkInput

if TYPE_CHECKING:
    from src.modules.rag.service import HybridRagService, RagIngestSummary


class KnowledgePackManifest(BaseModel):
    """Immutable metadata describing a versioned statutory Knowledge Pack."""

    model_config = ConfigDict(frozen=True, extra="ignore")

    pack_id: str = Field(min_length=1, max_length=80)
    version: str = Field(min_length=1, max_length=40)
    channel: str = Field(default="stable", min_length=1, max_length=32)
    embedding_model: str = Field(min_length=1, max_length=120)
    embedding_dim: int = Field(gt=0)
    min_app_version: str = Field(default="0.1.0")
    sha256: str = ""
    changelog: tuple[str, ...] = ()
    domains: tuple[str, ...] = ()


def load_pack_chunks(pack_dir: Path) -> tuple[KnowledgePackManifest, list[RagChunkInput]]:
    """Read manifest.json and chunk all SKILL.md files inside a Knowledge Pack directory."""
    manifest_path = pack_dir / "manifest.json"
    manifest = KnowledgePackManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))
    chunks: list[RagChunkInput] = []
    for skill_file in sorted(pack_dir.rglob("SKILL.md")):
        rel = skill_file.relative_to(pack_dir).as_posix()
        domain = rel.split("/", 1)[0].upper()
        markdown_text = skill_file.read_text(encoding="utf-8")
        chunks.extend(
            chunk_markdown_document(
                source_name=f"{manifest.pack_id}/{rel}",
                markdown_text=markdown_text,
                act_name=f"India {domain} ({manifest.version})",
            )
        )
    return manifest, chunks


async def build_preembedded_pack(
    pack_dir: Path,
    output_file: Path,
    embedder: EmbeddingProvider,
) -> KnowledgePackManifest:
    """Pre-embed a Knowledge Pack once at release time into a .jsonl.gz artifact."""
    manifest, chunks = load_pack_chunks(pack_dir)
    embedder_model = getattr(embedder, "model_name", None)
    if embedder_model and embedder_model != manifest.embedding_model:
        raise ValueError(
            f"Embedder model {embedder_model!r} != pack manifest {manifest.embedding_model!r}."
        )
    contextualized = [build_contextual_text(c.context_header, c.content) for c in chunks]
    vectors = await embedder.embed_documents(contextualized)

    lines: list[str] = []
    for chunk, vec in zip(chunks, vectors, strict=True):
        if len(vec) != manifest.embedding_dim:
            raise ValueError(
                f"Vector dim {len(vec)} != pack manifest {manifest.embedding_dim}."
            )
        record = {**chunk.model_dump(mode="json"), "embedding": vec}
        lines.append(json.dumps(record, separators=(",", ":"), sort_keys=True))

    raw_bytes = ("\n".join(lines) + "\n").encode("utf-8")
    digest = hashlib.sha256(raw_bytes).hexdigest()
    output_file.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(output_file, "wb") as gz:
        gz.write(raw_bytes)
    return manifest.model_copy(update={"sha256": digest})


async def sync_pack_to_db(
    service: HybridRagService,
    *,
    pack_dir: Path | None = None,
    preembedded_file: Path | None = None,
    manifest: KnowledgePackManifest | None = None,
) -> RagIngestSummary:
    """Idempotently install/update a Knowledge Pack and deactivate superseded chunks."""
    if preembedded_file is not None:
        if manifest is None:
            raise ValueError("manifest is required when syncing a preembedded_file.")
        with gzip.open(preembedded_file, "rb") as gz:
            raw_bytes = gz.read()
        if manifest.sha256 and hashlib.sha256(raw_bytes).hexdigest() != manifest.sha256:
            raise ValueError("Pre-embedded pack SHA-256 verification failed.")
        chunks: list[RagChunkInput] = []
        vectors: list[list[float]] = []
        for line in raw_bytes.decode("utf-8").splitlines():
            if not line.strip():
                continue
            item = json.loads(line)
            vectors.append(item.pop("embedding"))
            chunks.append(RagChunkInput.model_validate(item))
        summary = await service.ingest(
            chunks, pack_version=manifest.version, precomputed_vectors=vectors
        )
    elif pack_dir is not None:
        manifest, chunks = load_pack_chunks(pack_dir)
        summary = await service.ingest(chunks, pack_version=manifest.version)
    else:
        raise ValueError("Provide either pack_dir or preembedded_file.")

    active_digests = {
        compute_chunk_digest(
            derive_scope_key(c.scope, c.client_id),
            build_contextual_text(c.context_header, c.content),
        )
        for c in chunks
    }
    prefix = f"{manifest.pack_id}/%"
    result = await service.db.execute(
        update(RagKnowledgeChunk)
        .where(
            RagKnowledgeChunk.scope == "statutory_law",
            RagKnowledgeChunk.source_name.like(prefix),
            RagKnowledgeChunk.content_sha256.notin_(active_digests),
            RagKnowledgeChunk.is_active.is_(True),
        )
        .values(is_active=False)
    )
    await service.db.commit()
    deactivated = int(getattr(result, "rowcount", 0) or 0)
    return summary.model_copy(update={"deactivated": deactivated})


_PACK_TAG_RE = re.compile(r"^pack-(?P<pack_id>[a-z0-9-]+)-v(?P<version>.+)$")


async def discover_latest_pack_releases(
    repo: str,
    pack_ids: tuple[str, ...] = (),
    *,
    timeout: float = 20.0,
    transport: httpx.AsyncBaseTransport | None = None,
) -> list[tuple[str, str, str]]:
    """Discover the latest published GitHub Release URL for every pack (or filtered IDs)."""
    api_url = f"https://api.github.com/repos/{repo.strip('/')}/releases?per_page=50"
    async with httpx.AsyncClient(
        timeout=timeout, transport=transport, follow_redirects=True
    ) as client:
        resp = await client.get(api_url, headers={"Accept": "application/vnd.github+json"})
        resp.raise_for_status()
        releases = resp.json()

    allowed = {p.strip() for p in pack_ids if p.strip()}
    seen: dict[str, tuple[str, str, str]] = {}
    for rel in releases:
        if rel.get("draft") or rel.get("prerelease"):
            continue
        match = _PACK_TAG_RE.match(str(rel.get("tag_name") or ""))
        if not match:
            continue
        pack_id = match.group("pack_id")
        version = match.group("version")
        if allowed and pack_id not in allowed:
            continue
        if pack_id not in seen:
            url = f"https://github.com/{repo.strip('/')}/releases/download/{match.group(0)}"
            seen[pack_id] = (pack_id, version, url)
    return list(seen.values())


async def sync_all_latest_packs(
    service: HybridRagService,
    repo: str,
    pack_ids: tuple[str, ...] = (),
    *,
    force: bool = False,
    timeout: float = 60.0,
    transport: httpx.AsyncBaseTransport | None = None,
) -> list[RagIngestSummary]:
    """Discover and idempotently sync latest published packs, skipping already-active versions."""
    discovered = await discover_latest_pack_releases(
        repo, pack_ids, timeout=timeout, transport=transport
    )
    if not discovered:
        return []

    installed_rows = (
        await service.db.execute(
            select(RagKnowledgeChunk.source_name, RagKnowledgeChunk.pack_version)
            .where(
                RagKnowledgeChunk.scope == "statutory_law",
                RagKnowledgeChunk.is_active.is_(True),
                RagKnowledgeChunk.pack_version.is_not(None),
            )
            .distinct()
        )
    ).all()
    installed_versions = {
        (str(src).split("/", 1)[0], str(ver)) for src, ver in installed_rows if src and ver
    }

    summaries: list[RagIngestSummary] = []
    for pack_id, version, release_url in discovered:
        if not force and (pack_id, version) in installed_versions:
            continue
        summaries.append(
            await sync_pack_from_url(service, release_url, timeout=timeout, transport=transport)
        )
    return summaries


async def sync_pack_from_url(
    service: HybridRagService,
    release_base_url: str,
    *,
    timeout: float = 60.0,
    transport: httpx.AsyncBaseTransport | None = None,
) -> RagIngestSummary:
    """Download manifest.json + .pack.jsonl.gz from a release URL, verify SHA-256, and sync."""
    base = release_base_url.rstrip("/")
    async with httpx.AsyncClient(
        timeout=timeout, transport=transport, follow_redirects=True
    ) as client:
        manifest_resp = await client.get(f"{base}/manifest.json")
        manifest_resp.raise_for_status()
        manifest = KnowledgePackManifest.model_validate(manifest_resp.json())
        if not manifest.sha256:
            raise ValueError("Release manifest.json must include a non-empty sha256.")

        artifact_name = f"{manifest.pack_id}-{manifest.version}.pack.jsonl.gz"
        pack_resp = await client.get(f"{base}/{artifact_name}")
        pack_resp.raise_for_status()

    with tempfile.TemporaryDirectory() as tmp:
        pack_path = Path(tmp) / artifact_name
        pack_path.write_bytes(pack_resp.content)
        return await sync_pack_to_db(service, preembedded_file=pack_path, manifest=manifest)


async def _cli_async(args: argparse.Namespace) -> None:
    from src.core.config import get_settings
    from src.core.db import SessionLocal
    from src.modules.rag.providers import build_rag_providers
    from src.modules.rag.service import HybridRagService

    settings = get_settings()
    embedder, reranker = build_rag_providers(settings)

    if args.command == "build":
        pack_dir = Path(args.pack_dir)
        out_dir = Path(args.out_dir)
        manifest = KnowledgePackManifest.model_validate_json(
            (pack_dir / "manifest.json").read_text(encoding="utf-8")
        )
        artifact = out_dir / f"{manifest.pack_id}-{manifest.version}.pack.jsonl.gz"
        built = await build_preembedded_pack(pack_dir, artifact, embedder)
        (out_dir / "manifest.json").write_text(
            built.model_dump_json(indent=2) + "\n", encoding="utf-8"
        )
        print(f"Built {artifact} (sha256={built.sha256})")
        return

    async with SessionLocal() as db:
        service = HybridRagService(
            db,
            embedder,
            reranker,
            min_confidence=settings.RAG_MIN_CONFIDENCE,
            rerank_top_n=settings.RERANKER_TOP_N,
        )
        if args.release_url:
            summary = await sync_pack_from_url(service, args.release_url)
        elif args.preembedded_file:
            manifest = KnowledgePackManifest.model_validate_json(
                Path(args.manifest).read_text(encoding="utf-8")
            )
            summary = await sync_pack_to_db(
                service, preembedded_file=Path(args.preembedded_file), manifest=manifest
            )
        else:
            summary = await sync_pack_to_db(service, pack_dir=Path(args.pack_dir))
        print(f"Synced {summary.unique_processed} chunks (deactivated={summary.deactivated}).")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build or sync Ordline Knowledge Packs.")
    sub = parser.add_subparsers(dest="command", required=True)

    build_p = sub.add_parser("build", help="Pre-embed a pack into .pack.jsonl.gz + manifest.json")
    build_p.add_argument("--pack-dir", required=True)
    build_p.add_argument("--out-dir", required=True)

    sync_p = sub.add_parser("sync", help="Install/update a pack into AI_DB")
    sync_p.add_argument("--pack-dir")
    sync_p.add_argument("--preembedded-file")
    sync_p.add_argument("--manifest")
    sync_p.add_argument("--release-url")

    args = parser.parse_args()
    if args.command == "sync" and not (args.pack_dir or args.preembedded_file or args.release_url):
        parser.error("sync requires --pack-dir, --preembedded-file, or --release-url")
    if args.command == "sync" and args.preembedded_file and not args.manifest:
        parser.error("--preembedded-file requires --manifest")
    asyncio.run(_cli_async(args))


if __name__ == "__main__":
    main()
