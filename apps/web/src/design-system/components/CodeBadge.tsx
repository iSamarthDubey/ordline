import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────────────────────
   CodeBadge — Vritti Design System

   Inline monospace code/ID display. Replaces 4+ instances of
   hand-coded <code className="rounded bg-surface-inset px-2...">
   across InvitesView, RegistrationRequestsView, SettingsView, etc.

   Usage:
     <CodeBadge>EMP-0042</CodeBadge>
     <CodeBadge variant="brand">INV-A7X9</CodeBadge>
     <CodeBadge copyable>abc123-def456</CodeBadge>
   ───────────────────────────────────────────────────────────── */

const variantStyles = {
  default:
    "bg-surface-inset text-text-2 dark:bg-surface-card dark:text-text-2",
  brand:
    "bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400",
  muted:
    "bg-surface-page text-text-3 dark:bg-surface-hover dark:text-text-3",
} as const;

type CodeBadgeVariant = keyof typeof variantStyles;

type CodeBadgeProps = {
  children: ReactNode;
  variant?: CodeBadgeVariant;
  /** Uppercase transform (default: false) */
  uppercase?: boolean;
  className?: string;
  title?: string;
};

/**
 * Inline monospace code/ID display — Vritti Design System.
 */
export function CodeBadge({
  children,
  variant = "default",
  uppercase = false,
  className,
  title,
}: CodeBadgeProps) {
  return (
    <code
      title={title}
      className={cn(
        "inline-block shrink-0 whitespace-nowrap rounded px-2 py-0.5 font-mono text-sm font-semibold tracking-wider",
        variantStyles[variant],
        uppercase && "uppercase",
        className,
      )}
    >
      {children}
    </code>
  );
}
