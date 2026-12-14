"use client";
import { useState, useSyncExternalStore } from "react";
import { breakpoints } from "../../tokens.generated";
const desktopQuery = `(min-width: ${breakpoints.lg})`;
function subscribeDesktop(notify: () => void) {
  const query = matchMedia(desktopQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
const getDesktop = () => matchMedia(desktopQuery).matches;
const getServerDesktop = () => false;
/** Closing on navigation and breakpoint changes prevents a hidden modal from
 * keeping keyboard focus trapped when the desktop sidebar becomes visible. */
export function useShellNavigation(location: string) {
  const isDesktop = useSyncExternalStore(subscribeDesktop, getDesktop, getServerDesktop);
  const [open, setOpen] = useState(false);
  const [previous, setPrevious] = useState({ location, isDesktop });
  if (previous.location !== location || previous.isDesktop !== isDesktop) {
    setPrevious({ location, isDesktop });
    if (open) setOpen(false);
  }
  return { isDesktop, open: open && !isDesktop, onOpen: () => setOpen(true), onClose: () => setOpen(false) };
}
