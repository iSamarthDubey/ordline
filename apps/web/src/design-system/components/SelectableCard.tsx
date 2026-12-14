"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type SelectableCardProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** Whether this card is currently selected / active */
  selected: boolean;
  /** Card content */
  children: ReactNode;
};

/**
 * SelectableCard — Vritti Design System.
 *
 * A card-shaped button that toggles between selected and unselected states.
 * Used for role selectors, org pickers, option lists, and any "pick one" UI.
 *
 * Usage:
 *   <SelectableCard selected={isActive} onClick={() => pick(item)}>
 *     <h4>Admin</h4>
 *     <p>Full access</p>
 *   </SelectableCard>
 */
export const SelectableCard = forwardRef<HTMLButtonElement, SelectableCardProps>(
  ({ selected, children, className, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        aria-pressed={selected}
        className={cn(
          "w-full rounded-xl border p-4 text-left transition-all",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/20 focus-visible:ring-offset-1",
          "disabled:pointer-events-none disabled:opacity-50",
          selected
            ? "border-brand-500 bg-brand-50/50 ring-1 ring-brand-500/20 dark:border-brand-400 dark:bg-surface-hover"
            : "border-edge-default bg-surface-card hover:border-brand-200 hover:bg-surface-page dark:border-edge-default dark:bg-surface-card dark:hover:border-edge-strong dark:hover:bg-surface-hover",
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

SelectableCard.displayName = "SelectableCard";
