"use client";
import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { FormErrorSummary } from "./FormErrorSummary";
import { useDraftChanges } from "./useDraftChanges";
import { useUnsavedChanges } from "./useUnsavedChanges";

type Props = ComponentPropsWithoutRef<"form"> & {
  draft?: object;
  dirty?: boolean;
  pending?: boolean;
  error?: string | null;
  /** Change only after a successful save to accept the current values as the baseline. */
  resetKey?: unknown;
};

/** Inline editor lifecycle; features retain validation, submission and discard actions. */
export function DraftForm({ draft, dirty = false, pending = false, error, resetKey, children, onSubmit, ...props }: Props) {
  const changed = useDraftChanges(draft, true, resetKey);
  useUnsavedChanges(dirty || changed, pending);
  const errorRef = useRef<HTMLDivElement>(null);
  const [submitAttempt, setSubmitAttempt] = useState(0);
  useEffect(() => {
    if (error && !pending) errorRef.current?.focus();
  }, [error, pending, submitAttempt]);
  return <form {...props} aria-busy={pending} onSubmit={(event) => {
    if (pending) { event.preventDefault(); return; }
    setSubmitAttempt((attempt) => attempt + 1);
    onSubmit?.(event);
  }}>
    <FormErrorSummary ref={errorRef} message={error} />
    {children}
  </form>;
}
