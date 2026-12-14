"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

/* ─── Variant Styles ─── */

const variantStyles = {
  default:
    "text-text-3 hover:bg-surface-hover hover:text-text-1 focus-visible:ring-brand-500/20",
  ghost:
    "text-text-4 hover:bg-surface-hover/50 hover:text-text-2 focus-visible:ring-brand-500/20",
  outline:
    "text-text-3 border border-edge-default hover:bg-surface-hover hover:text-text-1 focus-visible:ring-brand-500/20 dark:border-edge-default",
  primary:
    "text-brand-500 hover:bg-brand-50 hover:text-brand-600 focus-visible:ring-brand-500/20 dark:hover:bg-surface-hover dark:text-brand-400 dark:hover:text-brand-300",
  danger:
    "text-text-3 hover:bg-status-danger/10 hover:text-status-danger focus-visible:ring-status-danger/20",
  success:
    "text-text-3 hover:bg-status-success/10 hover:text-status-success focus-visible:ring-status-success/20",
  warning:
    "text-text-3 hover:bg-status-warning/10 hover:text-status-warning focus-visible:ring-status-warning/20",
  info:
    "text-text-3 hover:bg-status-info/10 hover:text-status-info focus-visible:ring-status-info/20",
} as const;

const sizeStyles = {
  xs: "size-[var(--control-height-xs)] rounded-sm [&>svg]:size-3",
  sm: "size-[var(--control-height-sm)] rounded-md [&>svg]:size-3.5",
  md: "size-[var(--control-height-md)] rounded-md [&>svg]:size-4",
  lg: "size-[var(--control-height-md)] rounded-lg [&>svg]:size-5",
} as const;

const iconSizes = {
  xs: "h-3 w-3",
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
  lg: "h-4.5 w-4.5",
} as const;

export type IconButtonVariant = keyof typeof variantStyles;
export type IconButtonSize = keyof typeof sizeStyles;

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** The icon element (e.g., <Eye className="h-4 w-4" />) */
  icon: ReactNode;
  /** Accessible label (required for icon-only buttons) */
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  loading?: boolean;
};

/**
 * Icon-only action button — Vritti Design System.
 *
 * Use for inline row actions, toolbar toggles, and compact controls
 * where a text label would be too heavy.
 *
 * Usage:
 *   <IconButton icon={<Eye />} label="View details" />
 *   <IconButton icon={<Trash2 />} label="Delete" variant="danger" />
 *   <IconButton icon={<Edit2 />} label="Edit" variant="primary" size="sm" />
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      icon,
      label,
      variant = "default",
      size = "md",
      loading = false,
      disabled,
      className,
      ...rest
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type="button"
        aria-busy={loading || undefined}
        disabled={isDisabled}
        aria-label={label}
        className={cn(
          "inline-flex items-center justify-center transition-all",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-color)]",
          "disabled:pointer-events-none disabled:opacity-50",
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        {...rest}
      >
        {loading ? (
          <Loader2 className={cn(iconSizes[size], "animate-spin")} />
        ) : (
          icon
        )}
      </button>
    );
  },
);

IconButton.displayName = "IconButton";
