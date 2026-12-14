"use client";
import { useId, type ComponentProps } from "react";
import { Switch as Primitive } from "radix-ui";
import { cn } from "@/lib/utils";
import styles from "@/design-system/controls/controls.module.css";
import { fieldDescription } from "@/design-system/controls/field";
export type SwitchProps = ComponentProps<typeof Primitive.Root> & { label: string; description?: string };
export function Switch({ label, description, id: externalId, className, "aria-describedby": describedBy, ...props }: SwitchProps) {
  const autoId = useId();
  const id = externalId ?? autoId;
  return <div className="flex items-center gap-3">
    <Primitive.Root {...props} id={id} aria-describedby={fieldDescription(describedBy, id, description)}
      className={cn(styles.switch, styles.choice, className)}><Primitive.Thumb className={styles.thumb} /></Primitive.Root>
    <div><label htmlFor={id} className="text-sm text-text-1">{label}</label>
      {description && <p id={`${id}-desc`} className={styles.description}>{description}</p>}</div>
  </div>;
}
