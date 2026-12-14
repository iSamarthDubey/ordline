"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { Card, IconButton } from "@/design-system/components";
import { Heading, Text } from "../../typography";
import { actionBarClasses } from "../forms/FormActions";

interface SplitViewReaderProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function SplitViewReader({
  open,
  onClose,
  title,
  subtitle,
  children,
  actions,
  className = "",
}: SplitViewReaderProps) {
  const pane = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const subtitleId = useId();
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = pane.current;
    element?.focus({ preventScroll: true });
    return () => {
      const focusStayedInPane = !document.activeElement || document.activeElement === document.body || !!element?.contains(document.activeElement);
      if (focusStayedInPane && opener?.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
    };
  }, [open]);
  if (!open) return null;

  return (
    <Card
      noPadding
      ref={pane} tabIndex={-1} role="region" aria-labelledby={titleId} aria-describedby={subtitle ? subtitleId : undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented && !(event.target instanceof HTMLElement && event.target.closest('[role="dialog"], [role="alertdialog"]'))) {
          event.stopPropagation(); onClose();
        }
      }}
      className={`flex h-full min-w-0 flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-color)] ${className}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-edge-default p-4">
        <div className="min-w-0 flex-1">
          <Heading id={titleId} level={2} variant="h2">
            {title}
          </Heading>
          {subtitle && (
            <Text id={subtitleId} variant="bodySm" tone="secondary" className="mt-1">
              {subtitle}
            </Text>
          )}
        </div>
        <IconButton
          icon={<X className="h-5 w-5" />}
          variant="ghost"
          size="md"
          onClick={onClose}
          label="Close details"
        />
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 overscroll-contain">
        {children}
      </div>

      {/* Footer Actions (Optional) */}
      {actions && (
        <div className={`${actionBarClasses} border-t border-edge-default bg-surface-page p-4`}>
          {actions}
        </div>
      )}
    </Card>
  );
}
