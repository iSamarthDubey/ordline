"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

type AddCardProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** Primary label (e.g., "Add Organization") */
  label: string;
  /** Optional sublabel */
  description?: string;
  /** Icon to display (defaults to Plus) */
  icon?: ReactNode;
};

/**
 * AddCard — Vritti Design System.
 *
 * A dashed-border card button for "Add New" affordances.
 * Replaces raw `<button>` elements styled with dashed borders.
 *
 * Usage:
 *   <AddCard label="Add Organization" onClick={handleAdd} />
 *   <AddCard label="New Template" description="Create from scratch" onClick={fn} />
 */
export const AddCard = forwardRef<HTMLButtonElement, AddCardProps>(
  ({ label, description, icon, className, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-all",
          "border-edge-default text-text-3",
          "hover:border-brand-300 hover:bg-brand-50/30 hover:text-brand-500",
          "dark:border-edge-default dark:hover:border-brand-700 dark:hover:bg-brand-950/20 dark:hover:text-brand-400",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/20 focus-visible:ring-offset-1",
          "disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        {...rest}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-page dark:bg-surface-hover">
          {icon || <Plus className="h-5 w-5" />}
        </div>
        <div>
          <p className="text-sm font-medium">{label}</p>
          {description && (
            <p className="mt-0.5 text-xs text-text-4">{description}</p>
          )}
        </div>
      </button>
    );
  },
);

AddCard.displayName = "AddCard";
