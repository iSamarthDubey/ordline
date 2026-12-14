/** Server-page counts are separate from the rows rendered on the current page. */
export function clientPage<TRow>(rows: TRow[], page: number, perPage: number) {
  const currentPage = Math.min(Math.max(1, page), Math.max(1, Math.ceil(rows.length / perPage)));
  return { page: currentPage, rows: rows.slice((currentPage - 1) * perPage, currentPage * perPage), total: rows.length };
}

/** A settled, successful empty server page may have disappeared after a
 * deletion or approval. Never infer a new page from missing or stale counts. */
export function recoverServerPage({ page, perPage, total, rowCount, ready }: {
  page: number; perPage: number; total: number | null | undefined; rowCount: number; ready: boolean;
}) {
  if (!ready || rowCount !== 0 || total == null || !Number.isSafeInteger(total) || total < 0) return page;
  return Math.min(page, Math.max(1, Math.ceil(total / perPage)));
}

export function tablePagination(page: number, perPage: number, total: number | null | undefined, rowCount: number) {
  const totalPages = total == null ? null : Math.max(1, Math.ceil(total / perPage));
  const start = rowCount === 0 ? 0 : (page - 1) * perPage + 1;
  const end = rowCount === 0 ? 0 : (page - 1) * perPage + rowCount;
  return {
    totalPages,
    summary: total == null ? `Page ${page}` : rowCount === 0 ? `0 rows on this page · ${total} total` : `Showing ${start}–${Math.min(end, total)} of ${total}`,
    hasPrevious: page > 1,
    hasNext: totalPages != null && page < totalPages,
    showControls: page > 1 || (totalPages != null && totalPages > 1),
  };
}
