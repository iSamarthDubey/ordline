import { createElement, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { paddingClasses, responsiveClasses } from "./responsive";
import type { Align, Justify, LayoutElement, Responsive, Space } from "./types";
import type { BoxProps } from "./Box";
import styles from "./layout.module.css";

export type StackProps<E extends LayoutElement = "div"> = BoxProps<E> & {
  gap?: Responsive<Space>;
  align?: Align;
  justify?: Justify;
  wrap?: boolean;
};

type DirectionProps =
  | { direction?: "vertical"; hAlign?: Align; vAlign?: Justify }
  | { direction: "horizontal"; hAlign?: Justify; vAlign?: Align };

// Alignment resolution adapted from facebook/astryx Stack (MIT).
// See THIRD_PARTY_NOTICES.md. Styling and responsive token integration are Vritti's.
export function Stack<E extends LayoutElement = "div">({ as, children, className, gap = 4,
  direction = "vertical", align = "stretch", justify = "start", hAlign, vAlign,
  padding, paddingInline, paddingBlock, wrap = false, ...props
}: StackProps<E> & DirectionProps) {
  const resolvedHAlign = hAlign ?? (direction === "horizontal" ? justify : align);
  const resolvedVAlign = vAlign ?? (direction === "horizontal" ? align : justify);
  const mainAlign = direction === "horizontal" ? resolvedHAlign : resolvedVAlign;
  const crossAlign = direction === "horizontal" ? resolvedVAlign : resolvedHAlign;
  return createElement<HTMLAttributes<HTMLElement>>(as ?? "div", {
    ...props,
    className: cn(styles.stack, styles[direction === "horizontal" ? "row" : "column"],
      styles[`align_${crossAlign}`], styles[`justify_${mainAlign}`], wrap && styles.wrap,
      responsiveClasses("gap", gap), paddingClasses(padding, paddingInline, paddingBlock), className),
  }, children);
}

export function VStack<E extends LayoutElement = "div">(props: StackProps<E> & { hAlign?: Align; vAlign?: Justify }) {
  return <Stack<E> {...props} direction="vertical" />;
}

export function HStack<E extends LayoutElement = "div">(props: StackProps<E> & { hAlign?: Justify; vAlign?: Align }) {
  return <Stack<E> {...props} direction="horizontal" hAlign={props.hAlign ?? props.justify} vAlign={props.vAlign ?? props.align} />;
}
