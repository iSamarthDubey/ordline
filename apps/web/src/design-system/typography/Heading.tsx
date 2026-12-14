import { createElement, type ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";
import type { TextTone } from "./Text";
import styles from "./typography.module.css";

export type HeadingProps = Omit<ComponentPropsWithRef<"h1">, "style" | "color"> & {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  variant?: "display" | "h1" | "h2" | "h3";
  tone?: TextTone;
};

/** Heading hierarchy remains independent of its visual size. */
export function Heading({ level, variant = level === 1 ? "h1" : level === 2 ? "h2" : "h3",
  tone = "primary", children, className, ...props }: HeadingProps) {
  return createElement(`h${level}`, { ...props, className: cn(styles.heading, styles[variant], styles[tone], className) }, children);
}
