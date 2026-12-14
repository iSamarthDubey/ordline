"use client";
import { type ReactElement, type ReactNode } from "react";
import { Tooltip as Primitive } from "radix-ui";
export function Tooltip({ children, content, side = "top" }: { children: ReactElement; content: ReactNode; side?: "top" | "right" | "bottom" | "left" }) {
  return <Primitive.Root><Primitive.Trigger asChild>{children}</Primitive.Trigger>
    <Primitive.Portal><Primitive.Content side={side} sideOffset={8}
      className="z-[var(--z-tooltip)] max-w-64 rounded-md bg-[var(--color-text-primary)] px-2.5 py-1 text-xs font-medium text-[var(--color-background-body)] shadow-md select-none border border-transparent">
      {content}<Primitive.Arrow className="fill-[var(--color-text-primary)]" width={8} height={4} />
    </Primitive.Content></Primitive.Portal>
  </Primitive.Root>;
}
export const TooltipProvider = Primitive.Provider;
