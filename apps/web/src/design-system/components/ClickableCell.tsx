"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ClickableCellProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  children: ReactNode;
};

/**
 * ClickableCell — Vritti Design System.
 *
 * Inline button for clickable text, names, or avatars inside table cells.
 * Provides consistent hover, focus, and accessibility for table-row drill-downs.
 *
 * Usage:
 *   <ClickableCell onClick={() => openDetail(row)}>John Smith</ClickableCell>
 *   <ClickableCell onClick={() => view(row)}><Avatar src={url} /></ClickableCell>
 */
export const ClickableCell = forwardRef<HTMLButtonElement, ClickableCellProps>(
  ({ children, className, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "inline-flex items-center text-left transition-colors",
          "text-text-1 hover:text-brand-600 hover:underline",
          "outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-sm",
          "dark:hover:text-brand-400",
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

ClickableCell.displayName = "ClickableCell";
