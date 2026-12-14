"use client";
import { useContext, useEffect, useId } from "react";
import { UnsavedChangesContext } from "./UnsavedChangesProvider";

/** Native navigation/refresh protection. In-app dismissal stays owned by the editor. */
export function useUnsavedChanges(dirty: boolean, busy = false) {
  const guard = useContext(UnsavedChangesContext);
  const id = useId();
  useEffect(() => {
    guard?.register(id, { dirty, busy });
    return () => guard?.register(id, null);
  }, [guard, id, dirty, busy]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const preventUnload = (event: BeforeUnloadEvent) => {
      if (!guard || guard.shouldWarnOnUnload()) event.preventDefault();
    };
    window.addEventListener("beforeunload", preventUnload);
    return () => window.removeEventListener("beforeunload", preventUnload);
  }, [dirty, busy, guard]);
}
