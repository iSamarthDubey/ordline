"use client";

import { forwardRef, type InputHTMLAttributes, useId } from "react";
import styles from "@/design-system/controls/controls.module.css";
import { cn } from "@/lib/utils";

/* ─── Variant Styles ─── */

const sizeStyles = {
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
  lg: "h-5 w-5",
} as const;

export type CheckboxSize = keyof typeof sizeStyles;

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> & {
  /** Visual size of the checkbox */
  size?: CheckboxSize;
  /** Label rendered beside the checkbox */
  label?: string;
};

/**
 * Checkbox — Vritti Design System.
 *
 * Themed checkbox input using design tokens. Replaces raw `<input type="checkbox">`.
 *
 * Usage:
 *   <Checkbox checked={isChecked} onChange={handleChange} />
 *   <Checkbox checked={val} onChange={fn} label="Enable feature" size="lg" />
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ size = "md", label, className, id, ...rest }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;

    return (
      <label
        htmlFor={inputId}
        className={cn(
          "inline-flex items-center gap-2",
          rest.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
          className,
        )}
      >
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn(
            styles.choice,
            "rounded border-edge-default text-brand-500 transition-colors",
            "focus:ring-2 focus:ring-brand-500/20 focus:ring-offset-0",
            "checked:bg-brand-500 checked:border-brand-500",
            "dark:border-edge-strong dark:bg-surface-hover dark:checked:bg-brand-500",
            sizeStyles[size],
          )}
          {...rest}
        />
        {label && (
          <span className="text-sm text-text-2 select-none">{label}</span>
        )}
      </label>
    );
  },
);

Checkbox.displayName = "Checkbox";
