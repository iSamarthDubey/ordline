import { type ReactNode } from "react";

/* ─── Variant Styles ─── */

const variantStyles = {
  success:
    "bg-status-success/10 text-status-success-text ring-status-success/20",
  danger:
    "bg-status-danger/10 text-status-danger-text ring-status-danger/20",
  warning:
    "bg-status-warning/10 text-status-warning-text ring-status-warning/20",
  info: "bg-status-info/10 text-status-info-text ring-status-info/20",
  neutral:
    "bg-surface-inset text-text-2 ring-edge-strong/10 dark:bg-surface-hover dark:text-text-2 dark:ring-edge-default/20",
  primary:
    "bg-brand-50 text-brand-700 ring-brand-600/20 dark:bg-brand-50 dark:text-brand-500 dark:ring-brand-500/30",
} as const;

const dotColors = {
  success: "bg-status-success",
  danger: "bg-status-danger",
  warning: "bg-status-warning",
  info: "bg-status-info",
  neutral: "bg-surface-inset",
  primary: "bg-brand-500",
} as const;

export type BadgeVariant = keyof typeof variantStyles;

type BadgeProps = {
  variant?: BadgeVariant;
  dot?: boolean;
  children: ReactNode;
  className?: string;
};

/**
 * Pill badge with semantic color variants and optional leading dot.
 *
 * Usage:
 *   <Badge variant="success" dot>Active</Badge>
 *   <Badge variant="danger">Inactive</Badge>
 *   <Badge variant="neutral">Pending</Badge>
 */
export function Badge({
  variant = "neutral",
  dot = false,
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1",
        variantStyles[variant],
        className,
      ].join(" ")}
    >
      {dot && (
        <span className={`h-1.5 w-1.5 rounded-full ${dotColors[variant]}`} />
      )}
      {children}
    </span>
  );
}

/* ─── Status Badge Helper ─── */

/**
 * Maps common status strings to Badge variants.
 * Normalizes the value and renders a Badge with a dot.
 *
 * Usage:
 *   <StatusBadge value="present" />      → green
 *   <StatusBadge value="absent" />       → red
 *   <StatusBadge value="late" />         → amber
 *   <StatusBadge value="on_leave" />     → blue
 *   <StatusBadge value="active" />       → green
 *   <StatusBadge value="inactive" />     → red
 *   <StatusBadge value="approved" />     → green
 *   <StatusBadge value="rejected" />     → red
 *   <StatusBadge value="pending" />      → amber
 */
export function StatusBadge({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const n = value.toLowerCase().replace(/[_-]/g, "");

  let variant: BadgeVariant = "neutral";

  if (
    n === "present" ||
    n === "active" ||
    n.includes("approved") ||
    n.includes("completed") ||
    n.includes("success")
  ) {
    variant = "success";
  } else if (
    n.includes("absent") ||
    n.includes("inactive") ||
    n.includes("rejected") ||
    n.includes("deactivated") ||
    n.includes("failed")
  ) {
    variant = "danger";
  } else if (
    n.includes("late") ||
    n.includes("pending") ||
    n.includes("warning") ||
    n.includes("halfday")
  ) {
    variant = "warning";
  } else if (
    n.includes("leave") ||
    n.includes("info") ||
    n.includes("holiday")
  ) {
    variant = "info";
  }

  // Display with proper casing
  const display = value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Badge variant={variant} dot className={className}>
      {display}
    </Badge>
  );
}
