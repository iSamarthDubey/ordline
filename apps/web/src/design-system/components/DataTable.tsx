"use client";

import type { Key, ReactNode } from "react";
import { Checkbox } from "./Checkbox";
import { EmptyState } from "./EmptyState";

export type DataColumn<TRow> = {
  key: string;
  label: string;
  align?: "left" | "right";
  render: (row: TRow) => ReactNode;
};

export type DataTableProps<TRow> = {
  columns: readonly DataColumn<TRow>[];
  rows: readonly TRow[];
  getRowKey: (row: TRow, index: number) => Key;
  selectedKeys?: readonly Key[];
  onToggleRow?: (row: TRow) => void;
  onToggleAll?: (checked: boolean) => void;
  isRowSelectable?: (row: TRow) => boolean;
  onRowClick?: (row: TRow) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  selectAllLabel?: string;
};

/** High-density operational accounting table with tabular numbers and row selection. */
export function DataTable<TRow>({
  columns,
  rows,
  getRowKey,
  selectedKeys,
  onToggleRow,
  onToggleAll,
  isRowSelectable,
  onRowClick,
  emptyTitle = "No records",
  emptyDescription,
  selectAllLabel = "Select all rows",
}: DataTableProps<TRow>) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const selectable = Boolean(onToggleRow && selectedKeys);
  const selectableRows = isRowSelectable ? rows.filter(isRowSelectable) : rows;
  const allSelected =
    selectable &&
    selectableRows.length > 0 &&
    rows.every((r, idx) =>
      isRowSelectable && !isRowSelectable(r) ? true : selectedKeys!.includes(getRowKey(r, idx)),
    );

  return (
    <div className="ca-table-wrap">
      <table className="ca-table">
        <thead>
          <tr>
            {selectable && (
              <th className="ca-table-check">
                {onToggleAll && selectableRows.length > 0 && (
                  <Checkbox
                    aria-label={selectAllLabel}
                    checked={allSelected}
                    onChange={(e) => onToggleAll(e.target.checked)}
                  />
                )}
              </th>
            )}
            {columns.map((col) => (
              <th key={col.key} data-align={col.align ?? "left"}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const key = getRowKey(row, idx);
            const selected = selectable ? selectedKeys!.includes(key) : false;
            const canSelect = !isRowSelectable || isRowSelectable(row);
            return (
              <tr
                key={key}
                data-selected={selected ? "true" : undefined}
                data-clickable={onRowClick ? "true" : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {selectable && (
                  <td
                    className="ca-table-check"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    {canSelect && (
                      <Checkbox
                        aria-label={String(key)}
                        checked={selected}
                        onChange={() => onToggleRow!(row)}
                      />
                    )}
                  </td>
                )}
                {columns.map((col) => (
                  <td key={col.key} data-align={col.align ?? "left"}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
