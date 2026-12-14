"use client";
import { copy } from "@/config/copy";
import { useRef } from "react";
import { AlertDialog } from "radix-ui";
import { Button } from "./Button";
import { AlertBanner } from "./AlertBanner";
export type ConfirmDialogProps = {
  open: boolean; onConfirm: () => void; onCancel: () => void; title: string; description?: string;
  confirmLabel?: string; cancelLabel?: string; variant?: "danger" | "warning" | "default"; loading?: boolean; error?: string | null;
};
/** Confirmation is intentionally modal: outside clicks do not dismiss it; initial focus is Cancel. */
export function ConfirmDialog({ open, onConfirm, onCancel, title, description,
  confirmLabel = copy.commonConfirm, cancelLabel = copy.commonCancel, variant = "default", loading = false, error }: ConfirmDialogProps) {
  const opener = useRef<HTMLElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  return <AlertDialog.Root open={open} onOpenChange={(next) => { if (!next && !loading) onCancel(); }}>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="fixed inset-0 z-[var(--z-dialog)] bg-overlay-backdrop" />
      <AlertDialog.Content {...(!description ? { "aria-describedby": undefined } : {})}
        ref={content} tabIndex={-1}
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          if (loading) { event.preventDefault(); content.current?.focus(); }
        }}
        onCloseAutoFocus={(event) => { if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus({ preventScroll: true }); } }}
        onEscapeKeyDown={(event) => { if (loading) event.preventDefault(); }}
        className="fixed left-1/2 top-1/2 z-[var(--z-dialog)] w-[calc(100%-var(--space-8))] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge-default bg-surface-card p-6 text-text-1 shadow-elevated">
        <AlertDialog.Title className="text-base font-semibold">{title}</AlertDialog.Title>
        {description && <AlertDialog.Description className="mt-2 text-sm text-text-2">{description}</AlertDialog.Description>}
        {error && <AlertBanner variant="danger" className="mt-4">{error}</AlertBanner>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <AlertDialog.Cancel asChild><Button variant="secondary" disabled={loading}>{cancelLabel}</Button></AlertDialog.Cancel>
          <Button variant={variant === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>;
}
