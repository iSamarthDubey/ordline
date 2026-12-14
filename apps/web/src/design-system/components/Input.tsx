"use client";
import { forwardRef, type InputHTMLAttributes, type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";
import styles from "@/design-system/controls/controls.module.css";
import { FieldFrame } from "@/design-system/controls/FieldFrame";
import { fieldDescription } from "@/design-system/controls/field";
export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  label?: string; description?: string; error?: string; size?: "sm" | "md" | "lg";
  variant?: "default" | "unstyled"; leftIcon?: ReactNode; rightElement?: ReactNode; prefix?: string;
};
export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label, description, error, size = "md", variant = "default", leftIcon, rightElement, prefix,
  className, id: externalId, "aria-describedby": describedBy, "aria-invalid": invalid, ...rest
}, ref) => {
  const autoId = useId();
  const id = externalId ?? autoId;
  const decorated = variant === "default";
  return <FieldFrame id={id} label={label} description={description} error={error}>
    <div className={cn("relative flex items-center", prefix && decorated && styles.control, prefix && decorated && styles.prefixRow)}>
      {leftIcon && !prefix && <span aria-hidden="true" className="pointer-events-none absolute left-3 text-text-3">{leftIcon}</span>}
      {prefix && <span className={styles.prefix}>{prefix}</span>}
      <input suppressHydrationWarning {...rest} ref={ref} id={id}
        aria-describedby={fieldDescription(describedBy, id, description, error)} aria-invalid={error ? true : invalid}
        className={cn(decorated ? [styles.control, styles[size]] : styles.unstyled,
          prefix && decorated && styles.prefixInput, leftIcon && !prefix && styles.leading,
          rightElement && styles.trailing, className)} />
      {rightElement && <span className="absolute right-3 flex items-center">{rightElement}</span>}
    </div>
  </FieldFrame>;
});
Input.displayName = "Input";
