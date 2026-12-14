"""Shared deterministic types and canonical SHA-256 evidence digests."""

import hashlib
import json
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field

Amount = Annotated[Decimal, Field(ge=0, max_digits=18, decimal_places=2, allow_inf_nan=False)]


class FrozenModel(BaseModel):
    """Immutable strict Pydantic base for deterministic engine inputs and outputs."""

    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


def _canonical(value: Any) -> Any:
    if isinstance(value, BaseModel):
        return _canonical(value.model_dump(mode="python"))
    if isinstance(value, dict):
        return {
            str(k): _canonical(v)
            for k, v in sorted(value.items(), key=lambda item: str(item[0]))
        }
    if isinstance(value, list | tuple):
        return [_canonical(v) for v in value]
    if isinstance(value, Decimal):
        return format(value.normalize(), "f") if value != 0 else "0"
    if isinstance(value, date | datetime):
        return value.isoformat()
    return value


def canonical_digest(payload: Any) -> str:
    """Compute a deterministic SHA-256 digest over nested models, Decimals, and dates."""
    encoded = json.dumps(_canonical(payload), separators=(",", ":"), ensure_ascii=False).encode()
    return hashlib.sha256(encoded).hexdigest()
