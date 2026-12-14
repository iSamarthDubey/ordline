"use client";
import { type ReactElement, type ReactNode, type ComponentProps } from "react";
import { Popover as Primitive } from "radix-ui";
import { cn } from "@/lib/utils";
export type PopoverProps = ComponentProps<typeof Primitive.Root> & {
  trigger: ReactElement; children: ReactNode; label: string; className?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
};
export function Popover({ trigger, children, label, className, align = "start", side = "bottom", ...props }: PopoverProps) {
  return <Primitive.Root {...props}><Primitive.Trigger asChild>{trigger}</Primitive.Trigger>
    <Primitive.Portal><Primitive.Content aria-label={label} align={align} side={side} sideOffset={4}
      className={cn("z-[var(--z-dropdown)] max-w-[calc(100vw-var(--space-8))] rounded-lg border border-edge-default bg-surface-elevated p-4 text-text-1 shadow-elevated", className)}>
      {children}
    </Primitive.Content></Primitive.Portal>
  </Primitive.Root>;
}
