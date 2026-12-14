"use client";
import { copy } from "@/config/copy";

import { Avatar as Primitive } from "radix-ui";
import { cn } from "@/lib/utils";
export function Avatar({ name, src, size = "md", className }: { name: string; src?: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-12 w-12 text-base" };
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
  return <Primitive.Root role="img" aria-label={name} className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-hover text-text-1", sizes[size], className)}>
    {src && <Primitive.Image src={src} alt={copy.avatarText} className="h-full w-full object-cover" />}
    <Primitive.Fallback>{initials || "?"}</Primitive.Fallback>
  </Primitive.Root>;
}
