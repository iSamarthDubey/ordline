"use client";
import { useId, type ComponentProps } from "react";
import { RadioGroup as Primitive } from "radix-ui";
import { cn } from "@/lib/utils";
import styles from "@/design-system/controls/controls.module.css";
import cards from "./radio-cards.module.css";
export type RadioGroupProps = Omit<ComponentProps<typeof Primitive.Root>, "children"> & {
  label: string; options: readonly { value: string; label: string; description?: string; disabled?: boolean }[];
  variant?: "default" | "layout";
};
export function RadioGroup({ label, options, className, variant = "default", ...props }: RadioGroupProps) {
  const id = useId();
  return <fieldset className="min-w-0"><legend className={styles.label}>{label}</legend>
    <Primitive.Root {...props} aria-label={label} className={cn(variant === "layout" ? cards.grid : "flex flex-wrap gap-4", className)}>
      {options.map((option, index) => variant === "layout" ? <Primitive.Item key={option.value} value={option.value}
        disabled={option.disabled} className={cards.card} aria-labelledby={`${id}-${index}-label`} aria-describedby={option.description ? `${id}-${index}-description` : undefined}>
        <span className={cards.preview} data-layout-preview={option.value} aria-hidden="true">
          <span className={cards.previewHeader} /><span className={cards.previewSidebar} /><span className={cards.previewContent} />
        </span>
        <span className={cards.title} id={`${id}-${index}-label`}>{option.label}<Primitive.Indicator className={cards.selected} aria-hidden="true">✓</Primitive.Indicator></span>
        {option.description && <span className={cards.description} id={`${id}-${index}-description`}>{option.description}</span>}
      </Primitive.Item> : <div key={option.value} className="flex items-center gap-2">
        <Primitive.Item id={`${id}-${index}`} value={option.value} disabled={option.disabled}
          className={cn(styles.choice, "flex h-4 w-4 items-center justify-center rounded-full border border-edge-strong bg-surface-card disabled:opacity-50")}>
          <Primitive.Indicator className="h-2 w-2 rounded-full bg-primary" />
        </Primitive.Item><label htmlFor={`${id}-${index}`} className="text-sm text-text-2">{option.label}</label>
      </div>)}
    </Primitive.Root>
  </fieldset>;
}
