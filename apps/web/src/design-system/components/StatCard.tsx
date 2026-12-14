"use client";

import { type ReactNode } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

type StatCardProps = {
  /** The big number or value. */
  value: string | number;
  /** Label below/above the value. */
  label: string;
  /** Optional icon on the left or top. */
  icon?: ReactNode;
  /** Trend indicator: "+12.5%", "-3.2%", etc. */
  trend?: string;
  /** Whether the trend is positive, negative, or neutral. */
  trendDirection?: "up" | "down" | "neutral";
  /** Only show a comparison when the caller has an actual baseline. */
  comparisonLabel?: string;
  /** Card variant. */
  variant?: "default" | "glass";
  className?: string;
};

const trendStyles = {
  up: "text-status-success-text bg-status-success/10",
  down: "text-status-danger-text bg-status-danger/10",
  neutral: "text-text-3 bg-surface-inset",
} as const;

/**
 * Stat display card — Vritti Design System.
 *
 * Extracted from the 725-line dashboard page. Reusable across all dashboard pages.
 *
 * Usage:
 *   <StatCard label="Total Staff" value={247} trend="+12" trendDirection="up" />
 *   <StatCard label="Absent" value={4} icon={<AlertCircle />} variant="glass" />
 */
export function StatCard({
  value,
  label,
  icon,
  trend,
  trendDirection = "neutral",
  comparisonLabel,
  variant = "default",
  className,
}: StatCardProps) {
  const cardBase =
    variant === "glass"
      ? "bg-surface-glass backdrop-blur-xl border border-edge-subtle"
      : "bg-surface-card border border-edge-default shadow-card";

  return (
    <div
      className={cn(
        cardBase,
        "rounded-lg p-[var(--space-card)] transition-all duration-200",
        "hover:shadow-card-hover hover:border-edge-strong",
        className,
      )}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-label mb-1">{label}</p>
          <p className="text-2xl font-bold tracking-tight text-text-1 tabular-nums sm:text-3xl">
            {value}
          </p>
        </div>
        {icon && (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 border border-brand-100/60 dark:text-brand-400 dark:border-brand-800/40">
            {icon}
          </div>
        )}
      </div>

      {trend && (
        <div className="mt-3 flex items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
              trendStyles[trendDirection],
            )}
          >
            {trendDirection === "up" && <TrendingUp className="size-3" />}
            {trendDirection === "down" && <TrendingDown className="size-3" />}
            {trend}
          </span>
          {comparisonLabel && <span className="text-xs text-text-4">{comparisonLabel}</span>}
        </div>
      )}
    </div>
  );
}
