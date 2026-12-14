"use client";
import type { InputHTMLAttributes, ReactNode } from "react";
import { DetailField, Input, Select } from "../../components";

type Props = {
  label: string;
  id?: string;
  required?: boolean;
  editing: boolean;
  value?: string | number | null;
  displayValue?: ReactNode;
  type?: "text" | "email" | "date" | "number" | "tel" | "select";
  options?: { value: string; label: string }[];
  onChange: (value: string) => void;
  description?: string;
  error?: string;
  disabled?: boolean;
  readVariant?: "default" | "muted" | "inline";
  inputProps?: Pick<InputHTMLAttributes<HTMLInputElement>, "inputMode" | "autoComplete" | "autoCapitalize" | "spellCheck" | "onBlur">;
};

/** Domain adapters own parsing and validation; presentation stays shared. */
export function EditableDetailField({ label, editing, value, displayValue, id, required, type = "text",
  options = [], onChange, description, error, disabled, readVariant, inputProps }: Props) {
  if (!editing) return <DetailField label={label} variant={readVariant} value={displayValue ?? (value == null || value === "" ? "—" : String(value))} />;
  const common = { id, required, label: required ? `${label} (required)` : label, description, error, disabled, value: value == null ? "" : String(value) };
  if (type === "select") return <Select {...common} options={[{ value: "", label: "Not specified" }, ...options]}
    onChange={(event) => onChange(event.target.value)} />;
  return <Input {...common} {...inputProps} type={type} step={type === "number" ? "any" : undefined}
    onChange={(event) => onChange(event.target.value)} />;
}
