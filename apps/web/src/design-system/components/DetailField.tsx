import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────────────────────
   DetailField — Vritti Design System

   Label + value info tile for detail panels, drawers, and modals.
   Replaces the repeated pattern of hand-coded rounded bg-surface-inset
   blocks across StaffDetailDrawer, AttendanceView, LeaveView, etc.

   Usage:
     <DetailField label="Employee ID" value="EMP-0042" />
     <DetailField label="Department" value="Engineering" icon={<Building2 />} />
     <DetailField label="Status" value={<StatusBadge value="active" />} />
   ───────────────────────────────────────────────────────────── */

type DetailFieldProps = {
  /** Field label */
  label: string;
  /** Field value — string, number, or custom ReactNode (e.g., StatusBadge) */
  value: ReactNode;
  /** Optional leading icon */
  icon?: ReactNode;
  /** Visual variant */
  variant?: "default" | "muted" | "inline";
  className?: string;
};

/**
 * Label + value display — Vritti Design System.
 *
 * Use for read-only detail tiles in drawers, modals, and profile sections.
 */
export function DetailField({
  label,
  value,
  icon,
  variant = "default",
  className,
}: DetailFieldProps) {
  if (variant === "inline") {
    return (
      <div className={cn("flex items-center justify-between py-2", className)}>
        <span className="text-xs text-text-4">{label}</span>
        <span className="text-sm font-medium text-text-1">
          {value ?? "—"}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-md p-3",
        variant === "muted"
          ? "bg-surface-page dark:bg-surface-card/50"
          : "bg-surface-inset dark:bg-surface-card",
        className,
      )}
    >
      <div className="flex items-center gap-1.5">
        {icon && <span className="text-text-4">{icon}</span>}
        <p className="text-xs text-text-4">{label}</p>
      </div>
      <div className="mt-1 text-sm font-medium text-text-1">
        {value ?? "—"}
      </div>
    </div>
  );
}

/* ─── DetailGrid — Lay out multiple DetailFields ─── */

type DetailGridProps = {
  children: ReactNode;
  /** Number of columns (default: 2) */
  columns?: 1 | 2 | 3 | 4;
  className?: string;
};

const colStyles = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
} as const;

/**
 * Grid layout for DetailField groups.
 *
 * Usage:
 *   <DetailGrid columns={2}>
 *     <DetailField label="Name" value="Jane" />
 *     <DetailField label="Role" value="Engineer" />
 *   </DetailGrid>
 */
export function DetailGrid({
  children,
  columns = 2,
  className,
}: DetailGridProps) {
  return (
    <div className={cn("grid gap-3", colStyles[columns], className)}>
      {children}
    </div>
  );
}
