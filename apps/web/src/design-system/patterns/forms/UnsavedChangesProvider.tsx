"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";

type DraftState = { dirty: boolean; busy: boolean };
type Guard = {
  register: (id: string, state: DraftState | null) => void;
  blocked: () => boolean;
  requestNavigation: (action: () => void) => void;
  shouldWarnOnUnload: () => boolean;
};

export const UnsavedChangesContext = createContext<Guard | null>(null);

/** Editors register their state; application adapters own actual navigation. */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const drafts = useRef(new Map<string, DraftState>());
  const bypassUnload = useRef(false);
  const [states, setStates] = useState<Map<string, DraftState>>(() => new Map());
  const [requested, setRequested] = useState<{ action: () => void } | null>(null);
  const register = useCallback((id: string, state: DraftState | null) => {
    if (state) drafts.current.set(id, state);
    else drafts.current.delete(id);
    setStates(new Map(drafts.current));
  }, []);
  const blocked = useCallback(() => [...drafts.current.values()].some((state) => state.dirty || state.busy), []);
  const run = useCallback((action: () => void) => {
    bypassUnload.current = true;
    try { action(); }
    finally { window.setTimeout(() => { bypassUnload.current = false; }, 0); }
  }, []);
  const requestNavigation = useCallback((action: () => void) => {
    if (blocked()) setRequested((current) => current ?? { action });
    else run(action);
  }, [blocked, run]);
  const shouldWarnOnUnload = useCallback(() => !bypassUnload.current && blocked(), [blocked]);
  const guard = useMemo(() => ({ register, blocked, requestNavigation, shouldWarnOnUnload }), [register, blocked, requestNavigation, shouldWarnOnUnload]);
  const busy = [...states.values()].some((state) => state.busy);
  return <UnsavedChangesContext.Provider value={guard}>
    {children}
    <ConfirmDialog open={requested !== null} title="Discard unsaved changes?"
      description={busy ? "Wait for the current request to finish before leaving this page." : "Your changes have not been saved."}
      confirmLabel="Discard Changes" cancelLabel="Keep Editing" variant="danger"
      onCancel={() => setRequested(null)} onConfirm={() => {
        if (!requested || [...drafts.current.values()].some((state) => state.busy)) return;
        const { action } = requested;
        setRequested(null);
        run(action);
      }} />
  </UnsavedChangesContext.Provider>;
}

export function useNavigationGuard() {
  const guard = useContext(UnsavedChangesContext);
  if (!guard) throw new Error("Navigation adapters require UnsavedChangesProvider.");
  return guard;
}
