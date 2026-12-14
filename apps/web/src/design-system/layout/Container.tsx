import { createElement } from "react";
import { cn } from "@/lib/utils";
import type { BoxProps } from "./Box";
import type { LayoutElement } from "./types";
import { paddingClasses } from "./responsive";
import styles from "./layout.module.css";

export type ContainerProps<E extends LayoutElement = "div"> = BoxProps<E> & {
  width?: "readable" | "content" | "wide" | "fluid";
};

export function Container<E extends LayoutElement = "div">({ as, children, width = "content", className,
  padding, paddingBlock, paddingInline = { base: 4, sm: 6 }, ...props }: ContainerProps<E>) {
  return createElement(as ?? "div", { ...props,
    className: cn(styles.container, styles[width], paddingClasses(padding, paddingInline, paddingBlock), className),
  }, children);
}
