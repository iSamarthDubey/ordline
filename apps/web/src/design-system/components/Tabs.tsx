"use client";
import { type ComponentProps } from "react";
import { Tabs as Primitive } from "radix-ui";
import { cn } from "@/lib/utils";
export const Tabs = Primitive.Root;
export function TabsList({ className, ...props }: ComponentProps<typeof Primitive.List>) {
  return <Primitive.List {...props} className={cn("flex flex-wrap gap-1 rounded-lg bg-surface-inset p-1", className)} />;
}
export function TabsTrigger({ className, ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Trigger {...props} className={cn("rounded-md px-3 py-2 text-sm text-text-2 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--focus-color)] data-[state=active]:bg-surface-card data-[state=active]:text-text-1 disabled:opacity-50", className)} />;
}
export function TabsContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content {...props} className={cn("mt-4 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--focus-color)]", className)} />;
}
