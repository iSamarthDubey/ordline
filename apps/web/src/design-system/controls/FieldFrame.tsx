import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./controls.module.css";
export function FieldFrame({ id, label, description, error, className, children }: {
  id: string; label?: string; description?: string; error?: string; className?: string; children: ReactNode;
}) {
  return <div className={cn(styles.field, className)}>
    {label && <label htmlFor={id} className={styles.label}>{label}</label>}
    {description && <p id={`${id}-desc`} className={styles.description}>{description}</p>}
    {children}
    {error && <p id={`${id}-err`} role="alert" className={styles.error}>{error}</p>}
  </div>;
}
