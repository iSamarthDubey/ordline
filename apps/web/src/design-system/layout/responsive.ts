import type { Responsive, Space } from "./types";
import styles from "./utilities.generated.module.css";

/** Maps typed values to statically generated CSS; never injects runtime styles. */
type LayoutProperty = "gap" | "padding" | "paddingInline" | "paddingBlock" | "columns";

export function responsiveClasses<T extends string | number>(property: LayoutProperty, value: Responsive<T>): string {
  if (typeof value !== "object") return styles[`${property}_${value}`];
  return Object.entries(value).filter(([, step]) => step !== undefined)
    .map(([breakpoint, step]) => styles[`${breakpoint === "base" ? "" : `${breakpoint}_`}${property}_${step}`]).join(" ");
}

export function paddingClasses(padding?: Responsive<Space>, paddingInline?: Responsive<Space>, paddingBlock?: Responsive<Space>): string {
  const inline = paddingInline ?? padding;
  const block = paddingBlock ?? padding;
  return [inline !== undefined ? responsiveClasses("paddingInline", inline) : "",
    block !== undefined ? responsiveClasses("paddingBlock", block) : ""].filter(Boolean).join(" ");
}
