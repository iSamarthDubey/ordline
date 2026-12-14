import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A visible task boundary for save/cancel controls; the feature owns submission. */
export const actionBarClasses = "flex min-w-0 flex-wrap items-center justify-end gap-2";

export function FormActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div role="group" aria-label="Form actions" className={cn(actionBarClasses, "border-t border-edge-default pt-4", className)}>{children}</div>;
}
