import type { FormEvent } from "react";

export type SortDirection = "asc" | "desc";

export type ColumnDef = {
  readonly key: string;
  readonly label: string;
  readonly sortable?: boolean;
};

export type TableState<
  TColumn extends ColumnDef,
  TFilters extends Record<string, string>,
> = {
  /* ── Sort ── */
  sortKey: TColumn["key"];
  sortDirection: SortDirection;
  toggleSort: (key: string) => void;

  /* ── Pagination ── */
  page: number;
  setPage: (page: number) => void;
  perPage: number;

  /* ── Column Visibility ── */
  visibleColumns: Record<TColumn["key"], boolean>;
  toggleColumn: (key: string) => void;
  setVisibleColumns: (v: Record<TColumn["key"], boolean>) => void;

  /* ── Filters ── */
  filters: TFilters;
  setFilter: <K extends keyof TFilters>(key: K, value: TFilters[K]) => void;
  applyFilters: (e?: FormEvent<HTMLFormElement>) => void;
  resetFilters: () => void;
  appliedFilters: TFilters;

  /* ── Hydration ── */
  hydrated: boolean;
};
