"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─── Variant Styles (Vritti Design System) ─── */
export const buttonVariantStyles = {
  brand:
    "bg-primary text-primary-foreground hover:bg-action-primary-hover focus-visible:ring-brand-500/40 shadow-sm",
  primary:
    "bg-primary text-primary-foreground hover:bg-action-primary-hover focus-visible:ring-brand-500/40 shadow-sm",
  secondary:
    "bg-surface-card text-text-1 border border-edge-default hover:bg-surface-hover hover:border-edge-strong focus-visible:ring-brand-500/20 shadow-sm",
  danger:
    "bg-action-danger text-action-on-color hover:bg-action-danger-hover focus-visible:ring-status-danger/40 shadow-sm",
  ghost:
    "text-text-2 hover:bg-surface-hover hover:text-text-1 focus-visible:ring-brand-500/20",
  outline:
    "border border-edge-default text-text-1 hover:bg-surface-hover hover:border-edge-strong focus-visible:ring-brand-500/20",
  "danger-ghost":
    "text-status-danger hover:bg-status-danger/10 focus-visible:ring-status-danger/20",
} as const;

export const buttonSizeStyles = {
  xs: "min-h-[var(--control-height-xs)] px-2.5 text-xs gap-1 rounded-sm",
  sm: "min-h-[var(--control-height-sm)] px-3 text-xs gap-1.5 rounded-md",
  md: "min-h-[var(--control-height-md)] px-4 text-sm gap-2 rounded-md",
  lg: "min-h-[var(--control-height-lg)] px-5 text-sm gap-2 rounded-md",
} as const;

export type ButtonVariant = keyof typeof buttonVariantStyles;
export type ButtonSize = keyof typeof buttonSizeStyles;

export function buttonClasses(variant: ButtonVariant, size: ButtonSize, className?: string) {
  return cn("inline-flex items-center justify-center font-medium transition-all",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-color)]",
    "disabled:pointer-events-none disabled:opacity-50", buttonVariantStyles[variant], buttonSizeStyles[size], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
};

/**
 * Reusable button — Vritti Design System.
 *
 * Usage:
 *   <Button>Save</Button>
 *   <Button variant="brand" size="lg">Get Started</Button>
 *   <Button variant="danger" loading>Deleting…</Button>
 *   <Button variant="ghost" size="sm" icon={<Plus className="h-3.5 w-3.5" />}>Add</Button>
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      icon,
      iconRight,
      disabled,
      type = "button",
      className,
      children,
      ...rest
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        type={type}
        aria-busy={loading || undefined}
        ref={ref}
        disabled={isDisabled}
        className={buttonClasses(variant, size, className)}
        {...rest}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : icon ? (
          icon
        ) : null}
        {children}
        {iconRight && !loading ? iconRight : null}
      </button>
    );
  },
);

Button.displayName = "Button";
