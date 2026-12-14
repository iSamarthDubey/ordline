"use client";
import { useState } from "react";
import { sameDraft } from "./draft";

/** Features supply immutable, plain draft data. Capture a fresh baseline when reopened. */
export function useDraftChanges(draft: object | undefined, active = true, resetKey?: unknown) {
  const [baseline, setBaseline] = useState({ active, draft, resetKey });
  if (active !== baseline.active || !Object.is(resetKey, baseline.resetKey)) setBaseline({ active, draft, resetKey });
  const dirty = active && baseline.active && draft !== undefined && !sameDraft(draft, baseline.draft);
  return dirty;
}
