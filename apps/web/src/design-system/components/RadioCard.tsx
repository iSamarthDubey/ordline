"use client";

import type { ReactNode } from "react";
import styles from "./radio-cards.module.css";

/** Native radio semantics with a composable preview; all presentation comes from the shared theme. */
export function RadioCard({ name, value, label, checked, disabled, descriptionId, onValueChange, className, children }: {
  name: string; value: string; label: string; checked: boolean; disabled?: boolean;
  descriptionId?: string; onValueChange: (value: string) => void; className?: string; children: ReactNode;
}) {
  return <label className={className}>
    <input className={styles.nativeInput} type="radio" name={name} value={value} checked={checked} disabled={disabled}
      aria-label={label} aria-describedby={descriptionId} onChange={() => onValueChange(value)} />
    {children}
  </label>;
}
