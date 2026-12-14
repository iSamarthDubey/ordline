"use client";

import { ColumnVisibilityControl } from "./ColumnVisibilityControl";
import { TableExportGroup } from "./TableExportGroup";
import { Button, IconButton, Input } from "@/design-system/components";
import { Text } from "@/design-system/typography";
import { Filter, RotateCcw, RefreshCw, Search } from "lucide-react";
import { type FormEvent, type ReactNode, useId } from "react";
import { DateRangeFilter, type DateRangeFilterValue } from "./DateRangeFilter";
import { tableFilterCopy } from "./filter-copy";
import { dateRangeIssue } from "./date-range";
import styles from "./toolbar.module.css";

/** Shared search, date range, filters and table utilities for record workflows. */

type ColumnOption = {
  key: string;
  label: string;
};

export type DataPageToolbarProps = {
  /** Called on form submit (filter apply) */
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  /** Called when reset button is clicked */
  onReset?: () => void;

  /** Additional filters appear after shared search and date range. */
  children?: ReactNode;
  search?: {
    value: string;
    onChange: (value: string) => void;
    label: string;
    placeholder?: string;
    disabled?: boolean;
  };
  dateRange?: DateRangeFilterValue;

  /** Total record count to display */
  totalCount?: number | null;
  /** Whether data is currently loading */
  isLoading?: boolean;

  /* ── Column visibility ── */
  columns?: readonly ColumnOption[];
  columnVisibility?: Record<string, boolean>;
  onToggleColumn?: (key: string) => void;

  /* ── Export actions ── */
  onExportCsv?: () => void;
  onExportXlsx?: () => void;
  onExportPdf?: () => void;

  /* ── Extra actions (page-specific buttons) ── */
  actions?: ReactNode;
  exportDisabled?: boolean;
  exportScopeLabel?: string;
  hasFilters?: boolean;
  filtersDirty?: boolean;
  /** Prevent filter edits and submission while the owning workflow is busy. */
  filtersDisabled?: boolean;
  onRefresh?: () => void;
  isRefreshing?: boolean;
};

export function DataPageToolbar({
  onSubmit,
  onReset,
  children,
  search,
  dateRange,
  totalCount,
  isLoading,
  columns,
  columnVisibility,
  onToggleColumn,
  onExportCsv,
  onExportXlsx,
  onExportPdf,
  actions,
  exportDisabled,
  exportScopeLabel,
  hasFilters = true,
  filtersDirty = false,
  filtersDisabled = false,
  onRefresh,
  isRefreshing = false,
}: DataPageToolbarProps) {
  const hasExport = onExportCsv || onExportXlsx || onExportPdf;
  const hasColumns = columns && columnVisibility && onToggleColumn;
  const formId = useId();
  const rangeIssue = dateRange ? dateRangeIssue(dateRange) : null;
  const dateErrorId = `${formId}-date-range-error`;
  const dateError = rangeIssue?.reason === "reversed" ? tableFilterCopy.invalidDateRange
    : rangeIssue ? `${rangeIssue.field === "startDate" ? tableFilterCopy.fromDate : tableFilterCopy.toDate}: ${tableFilterCopy.invalidDate}` : null;

  return (
    <form
      id={formId}
      aria-label="Record controls"
      onSubmit={(e) => {
        e.preventDefault();
        if (filtersDisabled || rangeIssue) return;
        onSubmit?.(e);
      }}
      className={`${styles.toolbar} flex flex-col gap-3`}
    >
      <div className={styles.bar}>
        <fieldset className={styles.filters} disabled={filtersDisabled} aria-label="Search and Filters">
          <div className={styles.inputs}>
            {search && <div data-toolbar-search>
              <Input type="search" size="sm" aria-label={search.label} placeholder={search.placeholder ?? "Search…"}
                leftIcon={<Search aria-hidden="true" />} disabled={search.disabled} value={search.value}
                onChange={(event) => search.onChange(event.target.value)} />
            </div>}
            {dateRange && <DateRangeFilter {...dateRange} form={formId} disabled={filtersDisabled} errorId={dateErrorId} />}
            {children}
          </div>
          {hasFilters && <div className={styles.filterActions}>
            <Button type="submit" size="sm" variant={filtersDirty ? "primary" : "secondary"}
              icon={<Filter aria-hidden="true" />}>Apply</Button>
            {onReset && <IconButton type="button" variant="ghost" size="sm" onClick={onReset}
              label="Reset All Filters" title="Reset All Filters"
              icon={<RotateCcw aria-hidden="true" />} />}
          </div>}
        </fieldset>
        {(totalCount !== undefined || onRefresh || hasColumns || hasExport || actions) && <div className={styles.utilities} role="group" aria-label="Table tools">
          {totalCount !== undefined && <Text variant="bodySm" tone="secondary" className={styles.count} role="status" aria-live="polite">
            {isLoading ? "Loading records…" : totalCount == null ? "Record count unavailable" : `${totalCount} ${totalCount === 1 ? "record" : "records"}`}
          </Text>}
          {onRefresh && <IconButton type="button" variant="ghost" size="sm"
            label="Refresh Records" disabled={isLoading || isRefreshing} onClick={onRefresh}
            icon={<RefreshCw aria-hidden="true" />} />}
          {hasColumns && <ColumnVisibilityControl options={columns} visible={columnVisibility} onToggle={onToggleColumn} />}
          {hasExport && <TableExportGroup disabled={exportDisabled} scopeLabel={exportScopeLabel}
            onExportCsv={onExportCsv} onExportXlsx={onExportXlsx} onExportPdf={onExportPdf} />}
          {actions}
        </div>}
      </div>
      {dateError && <Text id={dateErrorId} variant="bodySm" className={styles.dateError} role="alert">{dateError}</Text>}
      {filtersDirty && <Text variant="bodySm" className="sr-only" role="status" aria-live="polite">Filters changed. Apply to update results.</Text>}
    </form>
  );
}
