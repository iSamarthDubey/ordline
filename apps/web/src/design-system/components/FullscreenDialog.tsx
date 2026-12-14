"use client";

import { useRef, type ReactNode } from "react";
import { Dialog } from "radix-ui";

/** Inset workspace overlay, with focus containment and Escape dismissal. */
export function FullscreenDialog({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  return <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[var(--z-dialog)] bg-text-1/30 backdrop-blur-sm" />
      <Dialog.Content ref={content} tabIndex={-1} aria-describedby={undefined}
        className="fixed inset-2 z-[var(--z-dialog)] flex flex-col overflow-hidden rounded-[var(--radius-page)] border border-edge-default bg-surface-card text-text-1 shadow-2xl outline-none sm:inset-3"
        onEscapeKeyDown={(event) => {
          if (event.target instanceof HTMLElement && event.target.closest('[data-escape-contained="true"]')) event.preventDefault();
        }}
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          event.preventDefault(); content.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus({ preventScroll: true }); }
        }}>
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
