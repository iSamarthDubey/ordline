"use client";
import { forwardRef, type TextareaHTMLAttributes, useId } from "react";
import { cn } from "@/lib/utils";
import styles from "@/design-system/controls/controls.module.css";
import { FieldFrame } from "@/design-system/controls/FieldFrame";
import { fieldDescription } from "@/design-system/controls/field";
export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string; description?: string; error?: string; variant?: "default" | "unstyled"; wrapperClassName?: string;
};
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({
  label, description, error, variant = "default", className, wrapperClassName, id: externalId,
  "aria-describedby": describedBy, "aria-invalid": invalid, ...rest
}, ref) => {
  const autoId = useId();
  const id = externalId ?? autoId;
  return <FieldFrame id={id} label={label} description={description} error={error} className={wrapperClassName}>
    <textarea suppressHydrationWarning {...rest} ref={ref} id={id} aria-describedby={fieldDescription(describedBy, id, description, error)}
      aria-invalid={error ? true : invalid} className={cn(variant === "default" ? [styles.control, styles.textarea] : [styles.unstyled, "resize-none"],
        className)} />
  </FieldFrame>;
});
Textarea.displayName = "Textarea";
