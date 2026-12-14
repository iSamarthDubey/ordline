"use client";

import { Slot } from "radix-ui";
import type { ReactElement } from "react";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "./Button";

/** Render a real anchor (including a router Link), without nesting a button. */
export function ButtonLink({ children, variant = "secondary", size = "md", className }: {
  children: ReactElement;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  return <Slot.Root className={buttonClasses(variant, size, className)}>{children}</Slot.Root>;
}
