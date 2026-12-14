"use client";

import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { Button } from "@/design-system/components/Button";

type SortDirection = "asc" | "desc";

export function SortableHeader({
  label,
  sortKey,
  activeSortKey,
  direction,
  onSort,
  className = "",
}: {
  label: string;
  sortKey: string;
  activeSortKey: string;
  direction: SortDirection;
  onSort: (sortKey: string) => void;
  className?: string;
}) {
  const isActive = activeSortKey === sortKey;

  return (
    <th scope="col" aria-sort={isActive ? (direction === "asc" ? "ascending" : "descending") : "none"} className={className}>
      <Button
        size="sm"
        variant="ghost"
        className="group inline-flex h-auto items-center gap-1.5 p-0 text-left text-xs font-semibold normal-case tracking-normal text-text-2 hover:bg-transparent hover:text-text-1"
        onClick={() => onSort(sortKey)}
      >
        <span className="whitespace-nowrap">{label}</span>
        {isActive ? (
          direction === "asc" ? (
            <ArrowUp className="h-3 w-3 text-brand-500" />
          ) : (
            <ArrowDown className="h-3 w-3 text-brand-500" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 text-text-4 group-hover:text-text-4 dark:text-text-2 dark:group-hover:text-text-4" />
        )}
      </Button>
    </th>
  );
}
