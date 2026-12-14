"use client";
import type { ReactNode } from "react";
import { Sheet } from "../../components/Sheet";
export function DetailDrawer({ open, title, subtitle, onClose, children }: {
  open: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode;
}) {
  return <Sheet open={open} title={title} description={subtitle} onClose={onClose}>{children}</Sheet>;
}
