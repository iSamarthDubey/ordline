"use client";
import type { ReactNode } from "react";
import { Button } from "./Button";
import { HStack, VStack } from "../layout";
import { Text } from "../typography";
/** Option interaction is shared; features own commands and side effects. */
export function CommandOption({ id, index, selected, label, description, icon, onSelect, onActive }: {
  id: string; index: number; selected: boolean; label: string; description?: string;
  icon: ReactNode; onSelect: () => void; onActive: () => void;
}) {
  return <Button id={id} role="option" aria-selected={selected} tabIndex={-1} data-index={index}
    variant="ghost" onClick={onSelect} onMouseEnter={onActive}
    className={`w-full h-auto justify-start text-left py-3 ${selected ? "bg-brand-50 text-brand-700 hover:bg-brand-50" : ""}`}>
    <HStack gap={3} align="center" className="min-w-0 w-full">
      <span className="shrink-0" aria-hidden>{icon}</span><VStack gap={1} className="min-w-0">
        <Text variant="bodySm" className="truncate">{label}</Text>
        {description && <Text variant="caption" tone="muted" className="truncate">{description}</Text>}
      </VStack>
    </HStack>
  </Button>;
}
