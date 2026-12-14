"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ToggleChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** Whether the chip is in the "on" / selected state */
  selected: boolean;
  /** Content inside the chip */
  children: ReactNode;
  /** Icon rendered before children */
  icon?: ReactNode;
};

/**
 * ToggleChip — Vritti Design System.
 *
 * A pill-shaped toggle for feature flags, filter tags, and multi-select options.
 * Replaces raw `<button>` elements used as on/off toggles.
 *
 * Usage:
 *   <ToggleChip selected={isOn} onClick={toggle}>GPS Tracking</ToggleChip>
 *   <ToggleChip selected={active} onClick={fn} icon={<Check />}>Enabled</ToggleChip>
 */
export const ToggleChip = forwardRef<HTMLButtonElement, ToggleChipProps>(
  ({ selected, children, icon, className, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={selected}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/20 focus-visible:ring-offset-1",
          "disabled:pointer-events-none disabled:opacity-50",
          selected
            ? "bg-brand-50 text-brand-600 ring-1 ring-brand-200 dark:bg-brand-950/40 dark:text-brand-400 dark:ring-brand-800"
            : "bg-surface-page text-text-3 ring-1 ring-edge-default hover:bg-surface-hover dark:bg-surface-hover dark:ring-edge-default dark:hover:bg-surface-inset",
          className,
        )}
        {...rest}
      >
        {icon}
        {children}
      </button>
    );
  },
);

ToggleChip.displayName = "ToggleChip";
