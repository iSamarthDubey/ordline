"use client";
import { copy } from "@/config/copy";

import { useId } from "react";
import { DropdownMenu } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "@/design-system/controls/controls.module.css";
import { FieldFrame } from "@/design-system/controls/FieldFrame";
export type Option = { label: string; value: string; disabled?: boolean };
export type MultiSelectProps = {
  id?: string; label?: string; options: Option[]; value: string[]; onChange: (value: string[]) => void;
  placeholder?: string; error?: string; disabled?: boolean;
};
export function MultiSelect({ id: externalId, label, options, value, onChange, placeholder = copy.multiSelectSelectOptions, error, disabled }: MultiSelectProps) {
  const autoId = useId();
  const id = externalId ?? autoId;
  const display = value.length ? value.map((selected) => options.find((option) => option.value === selected)?.label ?? selected).join(", ") : placeholder;
  return <FieldFrame id={id} label={label} error={error}>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" id={id} disabled={disabled} aria-label={label ?? placeholder}
          data-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          className={cn(styles.control, styles.md, "flex items-center justify-between gap-2 text-left")}>
          <span className="truncate">{display}</span><ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="vritti-menu" sideOffset={4} align="start">
          {options.length === 0 && <div className="px-3 py-2 text-sm text-text-3">{copy.multiSelectNoOptionsAvailable}</div>}
          {options.map((option) => <DropdownMenu.CheckboxItem key={option.value} checked={value.includes(option.value)}
            disabled={option.disabled} onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) => onChange(checked ? [...value.filter((entry) => entry !== option.value), option.value] : value.filter((entry) => entry !== option.value))}
            className="vritti-menu-item">
            <span className="flex-1">{option.label}</span>
            <DropdownMenu.ItemIndicator><Check aria-hidden="true" className="h-4 w-4" /></DropdownMenu.ItemIndicator>
          </DropdownMenu.CheckboxItem>)}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </FieldFrame>;
}
