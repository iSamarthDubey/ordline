"use client";
import { canToggleTableColumn } from "./columns";
import { Columns3 } from "lucide-react";
import { Checkbox, Button, Popover } from "../../components";
export function ColumnVisibilityControl({ title = "Columns", options, visible, onToggle }: {
  title?: string; options: readonly { key: string; label: string }[]; visible: Record<string, boolean>; onToggle: (key: string) => void;
}) {
  return <Popover label="Choose visible columns" trigger={<Button variant="ghost" size="sm" icon={<Columns3 aria-hidden="true" className="h-4 w-4" />}>{title}</Button>}>
    <div className="flex min-w-44 flex-col gap-2">
      <p className="text-xs font-medium text-text-2">Visible columns</p>
      {options.map((option) => <Checkbox key={option.key} label={option.label} disabled={!canToggleTableColumn(options.map((item) => item.key), visible, option.key)} checked={visible[option.key] !== false} onChange={() => onToggle(option.key)} />)}
    </div>
  </Popover>;
}
