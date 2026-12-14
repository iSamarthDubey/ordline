"use client";

import { Button } from "@/design-system/components";

export type TablePaginationProps = {
  page: number;
  summary: string;
  onPrevious: () => void;
  onNext: () => void;
  disableNext: boolean;
  disabled?: boolean;
};

export function TablePagination({
  page,
  summary,
  onPrevious,
  onNext,
  disableNext,
  disabled = false,
}: TablePaginationProps) {
  return (
    <nav aria-label="Table Pagination" className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p role="status" className="text-xs text-text-3">{summary}</p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onPrevious}
          disabled={disabled || page <= 1}
        >
          Previous
        </Button>
        <span aria-current="page" aria-label={`Page ${page}`} className="rounded-md bg-surface-inset px-2.5 py-1 text-xs font-semibold text-text-1">
          {page}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={onNext}
          disabled={disabled || disableNext}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

/** Attached result surfaces own one footer boundary and padding. */
export function TablePaginationFooter(props: TablePaginationProps) {
  return <div className="border-t border-edge-subtle px-5 py-3 dark:border-edge-default">
    <TablePagination {...props} />
  </div>;
}
