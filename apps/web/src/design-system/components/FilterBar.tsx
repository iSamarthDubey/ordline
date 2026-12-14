"use client";
import { copy } from "@/config/copy";


import { type FormEvent, type ReactNode } from "react";
import { RotateCcw, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────────────────────
   FilterBar — Vritti Design System
   Universal filter form + action bar for every data page.
   Wraps search input, filter selects, and action buttons
   (export, column visibility, create) into one consistent row.

   Usage:
     <FilterBar
       searchValue={filters.search}
       onSearchChange={(v) => setFilter("search", v)}
       onSubmit={applyFilters}
       onReset={resetFilters}
       actions={<ExportButton />}
     >
       <FilterBar.Select
         value={filters.status}
         onChange={(v) => setFilter("status", v)}
         options={[
           { value: "", label: "All statuses" },
           { value: "active", label: "Active" },
         ]}
       />
     </FilterBar>
   ───────────────────────────────────────────────────────────── */

/* ── Main FilterBar ── */

type FilterBarProps = {
  /** Current search string */
  searchValue: string;
  /** Called on each keystroke in the search input */
  onSearchChange: (value: string) => void;
  /** Called when filter form is submitted (Enter or Apply button) */
  onSubmit: (e?: FormEvent<HTMLFormElement>) => void;
  /** Called when "Reset" is clicked */
  onReset: () => void;
  /** Search placeholder text */
  searchPlaceholder?: string;
  /** Right-side action buttons (export, column toggle, create, etc.) */
  actions?: ReactNode;
  /** Filter selects / custom filter controls */
  children?: ReactNode;
  className?: string;
};

export function FilterBar({
  searchValue,
  onSearchChange,
  onSubmit,
  onReset,
  searchPlaceholder = "Search…",
  actions,
  children,
  className,
}: FilterBarProps) {
  const hasActiveFilters = searchValue.trim().length > 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(e);
      }}
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      {/* Left: Search + filter controls */}
      <div className="flex flex-1 flex-wrap items-center gap-2">
        {/* Search input */}
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-4" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="input-base w-full pl-9"
          />
        </div>

        {/* Filter selects (children) */}
        {children}

        {/* Reset button — only visible when filters are active */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-text-3 transition hover:bg-surface-hover hover:text-text-1"
            title={copy.filterBarResetAllFilters}
          >
            <RotateCcw className="h-3 w-3" />
            {copy.filterBarReset}</button>
        )}
      </div>

      {/* Right: Action buttons */}
      {actions && (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      )}
    </form>
  );
}

/* ── FilterBar.Select — Inline filter dropdown ── */

type FilterSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  className?: string;
  label?: string;
};

function FilterSelect({
  value,
  onChange,
  options,
  className,
  label,
}: FilterSelectProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("select-base w-auto min-w-[140px]", className)}
      aria-label={label}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

FilterBar.Select = FilterSelect;
