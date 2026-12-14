"use client";

import { useState } from "react";
import { AlertBanner, Button, Input, Select } from "../../components";
import { TablePagination } from "../table/TablePagination";
import { tablePagination } from "../table/pagination";

type Option = { value: string; label: string; disabled?: boolean };

/** Controlled remote selection. Domain adapters own fetching, permissions and record types. */
export function PagedRecordPicker({ label, value, options, selectedLabel, emptyLabel = "Select a record",
  searchPlaceholder, onChange, onSearch, page, perPage, total, onPageChange, loading = false,
  disabled = false, required = false, error, fieldError, id, onRetry }: {
  label: string; value: string; options: readonly Option[]; selectedLabel?: string; emptyLabel?: string;
  searchPlaceholder?: string; onChange: (value: string) => void; onSearch: (search: string) => void;
  page: number; perPage: number; total: number | null; onPageChange: (page: number) => void;
  loading?: boolean; disabled?: boolean; required?: boolean; error?: string; onRetry: () => void;
  id?: string; fieldError?: string;
}) {
  const [draft, setDraft] = useState("");
  const [selectedOption, setSelectedOption] = useState<Option | undefined>();
  const busy = disabled || loading;
  const pagination = tablePagination(page, perPage, total, options.length);
  return <div className="@container/record-picker min-w-0 space-y-4">
    <div className="grid min-w-0 items-end gap-2 @min-[30rem]/record-picker:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
      <Input label={`Search ${label.toLowerCase()}`} value={draft} disabled={disabled}
        onChange={(event) => setDraft(event.target.value)} placeholder={searchPlaceholder}
        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (!busy) onSearch(draft.trim()); } }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" disabled={busy} onClick={() => onSearch(draft.trim())}>Search</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => { setDraft(""); onSearch(""); }}>Reset search</Button>
      </div>
    </div>
    {error && <AlertBanner variant="danger">{error} <Button type="button" variant="ghost" disabled={busy} onClick={onRetry}>Retry</Button></AlertBanner>}
    <Select id={id} error={fieldError} label={label} required={required} value={value} disabled={busy || !!error}
      description={loading ? "Loading records…" : pagination.summary}
      onChange={(event) => { setSelectedOption(options.find((option) => option.value === event.target.value)); onChange(event.target.value); }} options={[{ value: "", label: emptyLabel },
        ...(value && !options.some((option) => option.value === value) ? [{ value, label: selectedOption?.value === value ? selectedOption.label : selectedLabel ?? "Selected record (name unavailable)" }] : []), ...options]} />
    {pagination.showControls && <TablePagination page={page} summary={pagination.summary} disabled={busy}
      onPrevious={() => onPageChange(Math.max(1, page - 1))} onNext={() => onPageChange(page + 1)} disableNext={!pagination.hasNext} />}
  </div>;
}
