"use client";
import { type ComponentProps } from "react";
import { Accordion as Primitive } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
export const Accordion = Primitive.Root;
export function AccordionItem({ className, ...props }: ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item {...props} className={cn("border-b border-edge-default", className)} />;
}
export function AccordionTrigger({ children, className, ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Header><Primitive.Trigger {...props} className={cn("group flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium text-text-1 focus-visible:outline-2 focus-visible:outline-[var(--focus-color)]", className)}>
    {children}<ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
  </Primitive.Trigger></Primitive.Header>;
}
export function AccordionContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content {...props} className={cn("pb-4 text-sm text-text-2", className)} />;
}
