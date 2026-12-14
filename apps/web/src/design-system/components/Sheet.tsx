"use client";
import type { ComponentProps } from "react";
import { Modal } from "./Modal";
export type SheetProps = Omit<ComponentProps<typeof Modal>, "placement" | "role"> & { side?: "left" | "right" };
/** A modal side panel shares Dialog's focus, Escape, and return-focus contract. */
export function Sheet({ side = "right", ...props }: SheetProps) { return <Modal {...props} placement={side} />; }
