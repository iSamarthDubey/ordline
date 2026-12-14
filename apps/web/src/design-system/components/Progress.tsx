import { type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
export type ProgressProps = Omit<HTMLAttributes<HTMLProgressElement>, "children"> & { label: string; value?: number; max?: number };
export function Progress({ label, value, max = 100, className, ...props }: ProgressProps) {
  const limit = Number.isFinite(max) && max > 0 ? max : 100;
  const normalized = value !== undefined && Number.isFinite(value) ? Math.min(limit, Math.max(0, value)) : undefined;
  return <progress {...props} aria-label={label} value={normalized} max={limit} className={cn("vritti-progress", className)} />;
}
