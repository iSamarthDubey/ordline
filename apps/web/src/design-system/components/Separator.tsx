import { Separator as Primitive } from "radix-ui";
import { type ComponentProps } from "react";
import { cn } from "@/lib/utils";
export function Separator({ className, orientation = "horizontal", ...props }: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root {...props} orientation={orientation} className={cn("shrink-0 bg-edge-default", orientation === "horizontal" ? "h-px w-full" : "w-px self-stretch", className)} />;
}
