"use client";
import { copy } from "@/config/copy";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "../../components/IconButton";
import { Sheet } from "../../components/Sheet";
import { ChatSurface } from "./Chat";
import styles from "./chat.module.css";
import { assistantPanelLimits, assistantPanelWidth } from "./panel-geometry";

const desktopQuery = "(min-width: 64rem)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const snapshot = () => window.matchMedia(desktopQuery).matches;
const subscribeViewport = (notify: () => void) => {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
};
const viewportSnapshot = () => window.innerWidth;
export function AssistantPanel({ open, onClose, title, titleIcon, width, onWidthChange, actions, children }: {
  open: boolean; onClose: () => void; title: string; width: number | null; onWidthChange: (width: number) => void;
  actions?: ReactNode; titleIcon?: ReactNode; children: ReactNode;
}) {
  const desktop = useSyncExternalStore(subscribe, snapshot, () => false);
  const viewportWidth = useSyncExternalStore(subscribeViewport, viewportSnapshot, () => 0);
  const displayedWidth = assistantPanelWidth(width, viewportWidth);
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const resizeStart = useRef<{ x: number; width: number } | null>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open || !desktop) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus({ preventScroll: true });
    return () => {
      if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, [open, desktop]);
  const resize = (next: number) => onWidthChange(assistantPanelWidth(next, window.innerWidth));
  if (!desktop) return <Sheet open={open} onClose={onClose} title={title} titleIcon={titleIcon} titleClassName={styles.title} headerActions={actions} maxWidth="max-w-xl" bodyClassName="flex min-h-0 flex-col overflow-hidden">
    <ChatSurface>{children}</ChatSurface>
  </Sheet>;
  if (!open) return null;
  return <aside ref={panel} tabIndex={-1} aria-labelledby={titleId} className={styles.dock} style={{ width: displayedWidth }}
    onKeyDown={(event) => { if (event.key === "Escape" && !event.defaultPrevented) { event.stopPropagation(); onClose(); } }}>
    <div role="separator" aria-label={copy.assistantPanelResizeAssistantPanel} aria-orientation="vertical" tabIndex={0}
      aria-valuemin={assistantPanelLimits.min} aria-valuemax={assistantPanelWidth(assistantPanelLimits.max, viewportWidth)} aria-valuenow={displayedWidth} className={styles.resize}
      onKeyDown={(event) => {
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          event.preventDefault(); resize(event.key === "Home" ? 320 : event.key === "End" ? 800 : displayedWidth + (event.key === "ArrowLeft" ? 20 : -20));
        }
      }}
      onPointerDown={(event) => { event.preventDefault(); resizeStart.current = { x: event.clientX, width: event.currentTarget.parentElement?.getBoundingClientRect().width ?? displayedWidth }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={(event) => { if (resizeStart.current) resize(resizeStart.current.width + resizeStart.current.x - event.clientX); }}
      onPointerUp={() => { resizeStart.current = null; }} onPointerCancel={() => { resizeStart.current = null; }} onLostPointerCapture={() => { resizeStart.current = null; }} />
    <ChatSurface toolbar={<><span id={titleId} className={styles.title}>{titleIcon}<span className={styles.titleText}>{title}</span></span><div className={styles.actions}>{actions}<IconButton label={copy.assistantPanelCloseAssistant} icon={<X size={16} />} onClick={onClose} /></div></>}>
      {children}
    </ChatSurface>
  </aside>;
}
