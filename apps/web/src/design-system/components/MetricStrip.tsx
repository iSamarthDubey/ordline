import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./metric-strip.module.css";

export type MetricTone = "neutral" | "brand" | "success" | "warning" | "danger";
type Metric = { label: string; value: ReactNode; icon?: ReactNode; detail?: ReactNode; tone?: MetricTone };

/** A quiet summary of related measures, separate from actionable priorities. */
export function MetricStrip({ metrics, label }: { metrics: readonly Metric[]; label: string }) {
  return <dl aria-label={label} data-count={Math.min(metrics.length, 4)} className={styles.strip}>
    {metrics.map((metric) => <div key={metric.label} className={styles.metric}>
      <dt className={styles.label}>{metric.label}{metric.icon && <span aria-hidden="true" className={styles.icon}>{metric.icon}</span>}</dt>
      <dd className={cn(styles.value, styles[metric.tone ?? "brand"])}>{metric.value}</dd>
      {metric.detail && <dd className={styles.detail}>{metric.detail}</dd>}
    </div>)}
  </dl>;
}
