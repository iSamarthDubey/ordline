import type { ComponentPropsWithRef } from "react";
import type { breakpoints, spacing } from "../tokens.generated";

export type Space = keyof typeof spacing extends `${infer Step extends number}` ? Step : never;
export type Responsive<T> = T | ({ base: T } & Partial<Record<keyof typeof breakpoints, T>>);
export type LayoutElement = "div" | "section" | "article" | "header" | "footer" | "main" | "aside" | "nav" | "ul" | "ol" | "form";
export type NativeLayoutProps<E extends LayoutElement> = Omit<ComponentPropsWithRef<E>, "as" | "style" | "color"> & { as?: E };
export type Align = "start" | "center" | "end" | "stretch" | "baseline";
export type Justify = "start" | "center" | "end" | "between" | "around" | "evenly";
