import { createElement } from "react";
import { cn } from "@/lib/utils";
import { paddingClasses } from "./responsive";
import type { LayoutElement, NativeLayoutProps, Responsive, Space } from "./types";
import styles from "./layout.module.css";

export type BoxProps<E extends LayoutElement = "div"> = NativeLayoutProps<E> & {
  padding?: Responsive<Space>;
  paddingInline?: Responsive<Space>;
  paddingBlock?: Responsive<Space>;
};

export function Box<E extends LayoutElement = "div">({ as, children, className, padding,
  paddingInline, paddingBlock, ...props }: BoxProps<E>) {
  return createElement(as ?? "div", {
    ...props,
    className: cn(styles.box, paddingClasses(padding, paddingInline, paddingBlock), className),
  }, children);
}
