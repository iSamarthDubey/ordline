"use client";
import { copy } from "@/config/copy";


import { type ReactNode } from "react";
import {
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────────────────────
   AlertBanner — Vritti Design System
   Replaces all inline error/warning/info/success banners
   that were copy-pasted across attendance, leave, payroll, etc.

   Usage:
     <AlertBanner variant="warning">
       Attendance regularization is enabled for this org.
     </AlertBanner>

     <AlertBanner variant="danger" dismissible onDismiss={() => setHidden(true)}>
       3 employees have payroll discrepancies.
     </AlertBanner>
   ───────────────────────────────────────────────────────────── */

type AlertVariant = "info" | "success" | "warning" | "danger";

type AlertBannerProps = {
  variant?: AlertVariant;
  children: ReactNode;
  /** Optional title line above the body text */
  title?: string;
  /** Show dismiss (X) button */
  dismissible?: boolean;
  /** Callback when dismiss is clicked */
  onDismiss?: () => void;
  /** Optional icon override (default: variant-appropriate icon) */
  icon?: ReactNode;
  className?: string;
};

const variantConfig: Record<
  AlertVariant,
  { icon: ReactNode; classes: string }
> = {
  info: {
    icon: <Info className="h-4 w-4 shrink-0" />,
    classes:
      "border-status-info/20 bg-status-info/[0.06] text-status-info-text dark:border-status-info/25 dark:text-status-info",
  },
  success: {
    icon: <CheckCircle2 className="h-4 w-4 shrink-0" />,
    classes:
      "border-status-success/20 bg-status-success/[0.06] text-status-success-text dark:border-status-success/25 dark:text-status-success",
  },
  warning: {
    icon: <AlertTriangle className="h-4 w-4 shrink-0" />,
    classes:
      "border-status-warning/20 bg-status-warning/[0.06] text-status-warning-text dark:border-status-warning/25 dark:text-status-warning",
  },
  danger: {
    icon: <XCircle className="h-4 w-4 shrink-0" />,
    classes:
      "border-status-danger/20 bg-status-danger/[0.06] text-status-danger-text dark:border-status-danger/25 dark:text-status-danger",
  },
};

export function AlertBanner({
  variant = "info",
  children,
  title,
  dismissible = false,
  onDismiss,
  icon,
  className,
}: AlertBannerProps) {
  const config = variantConfig[variant];

  return (
    <div
      role={variant === "danger" || variant === "warning" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
        config.classes,
        className,
      )}
    >
      <span className="mt-0.5">{icon ?? config.icon}</span>
      <div className="min-w-0 flex-1">
        {title && (
          <p className="mb-0.5 text-[length:var(--type-body-sm)] font-semibold">{title}</p>
        )}
        <div className="text-[length:var(--type-body-sm)] leading-relaxed">{children}</div>
      </div>
      {dismissible && (
        <button
          type="button"
          onClick={onDismiss}
          className="mt-0.5 shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100"
          aria-label={copy.alertBannerDismiss}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
