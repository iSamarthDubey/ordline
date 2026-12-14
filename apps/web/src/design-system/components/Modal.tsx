"use client";
import { copy } from "@/config/copy";


import { type ReactNode, type RefObject, useRef } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";

type ModalProps = {
  open: boolean;
  /** Prevent dismissing an in-flight form submission. */
  busy?: boolean;
  onClose: () => void;
  title: string;
  titleIcon?: ReactNode;
  titleClassName?: string;
  description?: string;
  role?: "dialog" | "alertdialog";
  placement?: "center" | "right" | "left";
  children: ReactNode;
  footer?: ReactNode;
  headerActions?: ReactNode;
  /** Max width class (default: "max-w-lg") */
  maxWidth?: string;
  /** Custom class for the modal body container */
  bodyClassName?: string;
  /** Optional initial focus target, without timers or React autoFocus races. */
  initialFocusRef?: RefObject<HTMLElement | null>;
};

/**
 * Accessible modal dialog built on Radix Dialog.
 * Traps focus, closes on Escape, and closes on backdrop click.
 *
 * Usage:
 *   <Modal open={isOpen} onClose={close} title="Create Staff" footer={<Button>Save</Button>}>
 *     <form>...</form>
 *   </Modal>
 */
export function Modal({
  open,
  busy = false,
  onClose,
  title,
  titleIcon,
  titleClassName,
  description,
  role = "dialog",
  placement = "center",
  children,
  footer,
  headerActions,
  maxWidth = "max-w-lg",
  bodyClassName,
  initialFocusRef,
}: ModalProps) {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => { if (!nextOpen && !busy) onClose(); }}>
      <Dialog.Portal>
        <div className={`fixed inset-0 z-[var(--z-dialog)] flex ${placement === "right" ? "justify-end" : placement === "left" ? "justify-start" : "items-center justify-center p-4 sm:p-6 md:p-8"}`}>
          {/* Backdrop */}
          <Dialog.Overlay
            className="absolute inset-0 bg-overlay-backdrop backdrop-blur-[2px]"
          />

          {/* Content */}
          <Dialog.Content
            role={role}
            onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
            onInteractOutside={(event) => { if (busy) event.preventDefault(); }}
            {...(!description ? { "aria-describedby": undefined } : {})}
            onOpenAutoFocus={(event) => {
              returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              if (initialFocusRef?.current) {
                event.preventDefault();
                initialFocusRef.current.focus({ preventScroll: true });
              }
            }}
            onCloseAutoFocus={(event) => {
              if (returnFocusRef.current?.isConnected) {
                event.preventDefault();
                returnFocusRef.current.focus({ preventScroll: true });
              }
            }}
            className={`relative z-10 flex max-h-full w-full flex-col overflow-hidden bg-surface-card shadow-elevated ${placement !== "center" ? "h-full" : "rounded-xl"} ${maxWidth}`}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-2 border-b border-edge-subtle px-3 py-3 sm:px-6 sm:py-4 dark:border-edge-default">
              <div>
                <Dialog.Title
                  className={`flex items-center gap-2 font-semibold text-text-1 ${titleClassName ?? "text-base"}`}
                >
                  {titleIcon && <span aria-hidden="true" className="shrink-0 [&>svg]:size-4">{titleIcon}</span>}{title}
                </Dialog.Title>
                {description && (
                  <Dialog.Description
                    className="mt-0.5 text-sm text-text-3"
                  >
                    {description}
                  </Dialog.Description>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1 max-sm:[&_button]:size-11">{headerActions}<Dialog.Close asChild>
                <IconButton disabled={busy} label={copy.modalCloseDialog} icon={<X className="h-4 w-4" />} />
              </Dialog.Close></div>
            </div>

            {/* Body */}
            <div className={`flex-1 min-h-0 ${bodyClassName ?? "overflow-y-auto px-6 py-4"}`}>
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="shrink-0 flex items-center justify-end gap-2 border-t border-edge-subtle px-6 py-3 dark:border-edge-default">
                {footer}
              </div>
            )}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
