"use client";

import { type ReactNode, type Key, useRef, useEffect } from "react";
import { VirtualTableBody } from "./VirtualTableBody";
import { cn } from "@/lib/utils";
import { MetricStrip, PageMotion, PageHeader, Card, TableSkeleton, AlertBanner, type MetricTone } from "../../components";
import { Text } from "../../typography";
import { DataState } from "../../components/DataState";
import { clientPage, recoverServerPage, tablePagination } from "./pagination";
import { DataPageToolbar } from "./DataPageToolbar";
import { filtersChanged } from "./filters";
import { SortableHeader } from "./SortableHeader";
import { TablePaginationFooter } from "./TablePagination";
import type { DateRangeFilterValue } from "./DateRangeFilter";

import type { ColumnDef, TableState } from "./types";
type TableExportActions = {
  onExportCsv: () => void; onExportXlsx: () => void; onExportPdf: () => void;
  pending?: boolean; error?: string | null; scopeLabel?: string;
};

/** Shared data-page composition. Features own queries, row content and actions. */

export type StatDef = {
  label: string;
  value: string | number;
  icon?: ReactNode;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
  tone?: MetricTone;
};

type RecordRendering<TRow, TColumn extends ColumnDef> = {
  renderRow: (row: TRow, index: number) => ReactNode;
  renderCells?: never;
  getRowKey?: never;
  renderActions?: never;
  rowActionsLabel?: string;
} | {
  /** Shared row composition keeps visible header and cell keys aligned. */
  renderCells: (row: TRow, index: number) => Record<TColumn["key"], ReactNode>;
  getRowKey: (row: TRow) => Key;
  renderRow?: never;
} & ({ renderActions?: undefined; rowActionsLabel?: string } | {
  renderActions: ((row: TRow) => ReactNode) | undefined;
  /** Required when providing actions so a missing column cannot silently hide them. */
  rowActionsLabel: string | undefined;
});

export type DataPageProps<
  TRow,
  TColumn extends ColumnDef,
  TFilters extends Record<string, string>,
> = {
  /* ── Shared page heading ── */
  title: string;
  subtitle?: string;
  /** Page-level actions (e.g. Add Staff). */
  headerActions?: ReactNode;
  /** Page-level notice above the heading, with standard section spacing. */
  notice?: ReactNode;

  /* ── Stat cards above the data surface (optional) ── */
  stats?: StatDef[];

  /* ── Alert banner slot (optional — above toolbar) ── */
  banner?: ReactNode;

  /* ── Tabs slot (optional — directly below the heading) ── */
  tabs?: ReactNode;

  /* ── Pre-table content slot (optional — custom content before table/toolbar) ── */
  preContent?: ReactNode;
  /** A sibling view can supply its own surfaces while keeping the same heading and tabs. */
  workspaceContent?: ReactNode;

  /* ── Table state (from useTableState) ── */
  tableState: TableState<TColumn, TFilters>;

  /* ── Export actions (from useTableExport) ── */
  exportActions?: TableExportActions;

  /* ── Data & rendering ── */
  columns: readonly TColumn[];
  data: TRow[];
  totalCount?: number | null;
  /** Client mode accepts the complete filtered collection; server mode accepts one API page. */
  paginationMode?: "server" | "client";
  isLoading?: boolean;
  /** Explicit server request state; cached data survives refresh failures. */
  hasData?: boolean;
  error?: string | null;
  isRefreshing?: boolean;
  onRetry?: () => void;
  tableDescription?: string;
  /** Optional: render custom header cells (defaults to SortableHeader per column) */
  renderHeader?: (column: TColumn) => ReactNode;

  /* ── Toolbar ── */
  /** Filter elements for the toolbar (search is built-in) */
  toolbarFilters?: ReactNode;
  /** Extra action buttons for the toolbar */
  toolbarActions?: ReactNode;
  /** Shared toolbar composition for non-table views, such as template cards. */
  toolbar?: ReactNode;
  /** Search placeholder text */
  searchPlaceholder?: string;
  /** Optional date range uses the same compact picker on every data page. */
  dateRange?: DateRangeFilterValue;
  /** Hide toolbar entirely (for pages that don't need search/filter) */
  hideToolbar?: boolean;
  /** Hide the table entirely (for tabs that use custom preContent instead of a table) */
  hideTable?: boolean;

  /* ── Empty state ── */
  emptyIcon?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;

  /* ── Layout ── */
  className?: string;
  /** Content after the main card (modals, side panels, etc.) */
  children?: ReactNode;

  /* ── Virtualization ── */
  enableVirtualization?: boolean;
  onEndReached?: () => void;
} & RecordRendering<TRow, TColumn>;

export function DataPage<
  TRow,
  TColumn extends ColumnDef,
  TFilters extends Record<string, string>,
>({
  title,
  subtitle,
  headerActions,
  notice,
  stats,
  banner,
  tabs,
  preContent,
  workspaceContent,
  tableState,
  exportActions,
  columns,
  data: sourceRows,
  totalCount: sourceTotal,
  paginationMode = "server",
  isLoading,
  hasData,
  error,
  isRefreshing = false,
  onRetry,
  rowActionsLabel,
  tableDescription,
  renderRow,
  renderCells,
  getRowKey,
  renderActions,
  renderHeader,
  toolbarFilters,
  toolbarActions,
  toolbar,
  searchPlaceholder = "Search…",
  dateRange,
  hideToolbar,
  hideTable,
  emptyIcon,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filters.",
  className,
  children,
  enableVirtualization = false,
  onEndReached,
}: DataPageProps<TRow, TColumn, TFilters>) {
  const {
    sortKey,
    sortDirection,
    toggleSort,
    page: requestedPage,
    setPage,
    perPage,
    visibleColumns,
    toggleColumn,
    filters,
    appliedFilters,
    setFilter,
    applyFilters,
    resetFilters,
  } = tableState;
  const client = paginationMode === "client" ? clientPage(sourceRows, requestedPage, perPage) : null;
  const data = client?.rows ?? sourceRows;
  const page = client?.page ?? requestedPage;
  const totalCount = client?.total ?? sourceTotal;
  useEffect(() => {
    if (paginationMode === "client" && requestedPage !== page) setPage(page);
  }, [paginationMode, requestedPage, page, setPage]);

  const visibleCols = columns.filter(
    (col) => (visibleColumns as Record<string, boolean>)[col.key] !== false,
  );

  const pagination = tablePagination(page, perPage, totalCount, data.length);
  const dataAvailable = hasData ?? (data.length > 0 || (!isLoading && !error));
  const recoveredPage = recoverServerPage({ page: requestedPage, perPage, total: totalCount, rowCount: data.length,
    ready: paginationMode === "server" && dataAvailable && !isLoading && !isRefreshing && !error });
  useEffect(() => {
    if (recoveredPage !== requestedPage) setPage(recoveredPage);
  }, [recoveredPage, requestedPage, setPage]);
  const cellCount = visibleCols.length + (rowActionsLabel ? 1 : 0);
  function renderRecord(row: TRow, index: number) {
    if (renderCells && getRowKey) {
      const cells = renderCells(row, index);
      return <tr key={getRowKey(row)}>
        {visibleCols.map((column) => <td key={column.key}>{cells[column.key as TColumn["key"]]}</td>)}
        {rowActionsLabel && <td>{renderActions?.(row)}</td>}
      </tr>;
    }
    if (renderRow) return renderRow(row, index);
    throw new Error("DataPage requires a row renderer or keyed cells with a stable row key.");
  }

  /* ── Virtualization Setup ── */
  const parentRef = useRef<HTMLDivElement>(null);
  const recordControls = !hideToolbar && (toolbar ?? <DataPageToolbar
    search={"search" in filters ? {
      value: (filters as Record<string, string>).search ?? "",
      onChange: (value) => setFilter("search" as keyof typeof filters, value as (typeof filters)[keyof typeof filters]),
      label: `Search ${title}`,
      placeholder: searchPlaceholder,
    } : undefined}
    dateRange={dateRange}
    hasFilters={Object.keys(filters).length > 0 || !!toolbarFilters || !!dateRange}
    filtersDirty={filtersChanged(filters, appliedFilters)} onSubmit={applyFilters} onReset={resetFilters}
    totalCount={totalCount} isLoading={isLoading} isRefreshing={isRefreshing} onRefresh={onRetry}
    columns={columns} columnVisibility={visibleColumns as Record<string, boolean>} onToggleColumn={toggleColumn}
    exportDisabled={!dataAvailable || data.length === 0 || isLoading || isRefreshing || exportActions?.pending}
    onExportCsv={exportActions?.onExportCsv} onExportXlsx={exportActions?.onExportXlsx} onExportPdf={exportActions?.onExportPdf}
    exportScopeLabel={exportActions?.scopeLabel} actions={toolbarActions}>
    {toolbarFilters}
  </DataPageToolbar>);

  return (
    <PageMotion className={cn("vritti-page vritti-data-page", className)}>
      {notice}
      <PageHeader title={title} subtitle={subtitle} actions={headerActions} />
      {tabs}
      {/* ── Stat Cards Grid (above main table card) ── */}
      {stats && stats.length > 0 && (
        <MetricStrip label={`${title} summary`} metrics={stats.map((stat) => ({
          label: stat.label, value: stat.value, detail: stat.trend, tone: stat.tone,
        }))} />
      )}

      <div className="vritti-data-content">
        {workspaceContent === undefined && recordControls}

      {/* ── Main Data Card ── */}
      {workspaceContent !== undefined ? workspaceContent : <Card noPadding className="overflow-hidden">

        {/* ── Banner (inside card) ── */}
        {banner && <div className="px-5 pt-4">{banner}</div>}
        {exportActions?.pending && <Text role="status" className="px-5 pt-4" variant="bodySm" tone="secondary">Preparing export…</Text>}
        {exportActions?.error && <AlertBanner variant="danger" title="Export failed" className="mx-5 mt-4">{exportActions.error}</AlertBanner>}

        {/* ── Custom content uses the same toolbar position as table views. ── */}
        {preContent}

        {/* ── Table ── */}
        {!hideTable && (
          <DataState label={title.toLowerCase()} errorDescription={error ?? undefined} loading={!!isLoading} failed={!!error} hasData={dataAvailable}
            empty={data.length === 0} retrying={isRefreshing} onRetry={onRetry}
            loadingContent={<TableSkeleton rows={Math.min(perPage, 8)} cols={cellCount || 1} />}
            emptyIcon={emptyIcon} emptyTitle={emptyTitle} emptyDescription={emptyDescription}>
            <div
              ref={enableVirtualization ? parentRef : undefined}
              role="region" aria-label={`${title} table`} tabIndex={0}
              className={cn("overflow-x-auto focus-visible:outline-2 focus-visible:outline-brand-500", enableVirtualization && "max-h-[600px] overflow-y-auto relative")}
            >
              <table className="vritti-table" aria-busy={!!isRefreshing}>
                <caption className="sr-only">{title}{tableDescription ? `. ${tableDescription}` : ""}</caption>
                <thead className={cn(enableVirtualization && "sticky top-0 z-10 bg-background")}>
                  <tr>
                    {visibleCols.map((col) =>
                      renderHeader ? (
                        renderHeader(col)
                      ) : col.sortable === false ? (
                        <th key={col.key} scope="col">{col.label}</th>
                      ) : (
                        <SortableHeader
                          key={col.key}
                          label={col.label}
                          sortKey={col.key}
                          activeSortKey={sortKey}
                          direction={sortDirection}
                          onSort={toggleSort}
                        />
                      ),
                    )}
                    {rowActionsLabel && <th scope="col">{rowActionsLabel}</th>}
                  </tr>
                </thead>
                {enableVirtualization ? <VirtualTableBody count={data.length} parentRef={parentRef} cellCount={cellCount} renderRecord={(index) => renderRecord(data[index], index)} onEndReached={onEndReached} /> : <tbody>{data.map((row, i) => renderRecord(row, i))}</tbody>}
              </table>
            </div>
          </DataState>
        )}

        {/* ── Pagination ── */}
        {!hideTable && dataAvailable && pagination.showControls && (
            <TablePaginationFooter
              disabled={!!isLoading || isRefreshing}
              page={page}
              summary={pagination.summary}
              onPrevious={() => setPage(Math.max(1, page - 1))}
              onNext={() => setPage(page + 1)}
              disableNext={!pagination.hasNext || !!isLoading || isRefreshing}
            />
        )}
      </Card>}

      {/* ── Post-card content (modals, side panels) ── */}
        {children}
      </div>
    </PageMotion>
  );
}
