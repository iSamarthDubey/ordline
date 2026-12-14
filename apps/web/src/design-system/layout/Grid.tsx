import { createElement } from "react";
import { cn } from "@/lib/utils";
import { responsiveClasses } from "./responsive";
import type { Align, LayoutElement, NativeLayoutProps, Responsive, Space } from "./types";
import styles from "./layout.module.css";

export type GridColumns = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type GridProps<E extends LayoutElement = "div"> = NativeLayoutProps<E> & {
  columns?: Responsive<GridColumns>;
  gap?: Responsive<Space>;
  align?: Align;
};

export function Grid<E extends LayoutElement = "div">({ as, children, className, columns = 1,
  gap = 4, align = "stretch", ...props }: GridProps<E>) {
  return createElement(as ?? "div", {
    ...props,
    className: cn(styles.grid, styles[`align_${align}`], responsiveClasses("columns", columns),
      responsiveClasses("gap", gap), className),
  }, children);
}
