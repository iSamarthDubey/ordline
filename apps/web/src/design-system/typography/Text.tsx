import { createElement, type ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";
import styles from "./typography.module.css";

export type TextTone = "primary" | "secondary" | "muted" | "subtle";
export type TextProps<E extends "p" | "span" | "div" = "p"> = Omit<ComponentPropsWithRef<E>, "as" | "style" | "color"> & {
  as?: E;
  variant?: "body" | "bodySm" | "caption" | "label";
  tone?: TextTone;
};

export function Text<E extends "p" | "span" | "div" = "p">({ as, children, className,
  variant = "body", tone = "primary", ...props }: TextProps<E>) {
  return createElement(as ?? "p", { ...props, className: cn(styles.text, styles[variant], styles[tone], className) }, children);
}
