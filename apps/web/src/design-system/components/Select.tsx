"use client";
import { forwardRef, type SelectHTMLAttributes, type ReactNode, useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "@/design-system/controls/controls.module.css";
import { FieldFrame } from "@/design-system/controls/FieldFrame";
import { fieldDescription } from "@/design-system/controls/field";
export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
  label?: string; description?: string; error?: string; size?: "sm" | "md" | "lg"; placeholder?: string;
  options?: { value: string; label: string; disabled?: boolean }[]; leftIcon?: ReactNode;
};
export const Select = forwardRef<HTMLSelectElement, SelectProps>(({
  label, description, error, size = "md", placeholder, options, leftIcon, className, children,
  id: externalId, "aria-describedby": describedBy, "aria-invalid": invalid, ...rest
}, ref) => {
  const autoId = useId();
  const id = externalId ?? autoId;
  return <FieldFrame id={id} label={label} description={description} error={error}>
    <div className="relative">
      {leftIcon && <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-3">{leftIcon}</span>}
      <select {...rest} ref={ref} id={id} aria-describedby={fieldDescription(describedBy, id, description, error)}
        aria-invalid={error ? true : invalid} className={cn(styles.control, styles.select, styles[size],
          leftIcon && styles.leading, className)}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {children}
        {options?.map((option) => <option key={option.value} {...option}>{option.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
    </div>
  </FieldFrame>;
});
Select.displayName = "Select";
