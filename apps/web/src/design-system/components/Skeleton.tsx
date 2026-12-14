import { Card } from "./Card";

export function Skeleton({
  className = "",
  round = false,
}: {
  className?: string;
  round?: boolean;
}) {
  return (
    <div
      className={`skeleton ${round ? "!rounded-full" : ""} ${className}`}
      aria-hidden
    />
  );
}

/* ─── Pre-composed skeletons ─── */

/** A row of 4 stat-card skeletons matching the Overview grid. */
export function StatCardSkeleton() {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-9 !rounded-lg" />
      </div>
      <Skeleton className="mt-4 h-8 w-16" />
      <Skeleton className="mt-2 h-3 w-20" />
    </Card>
  );
}

export function StatCardGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <StatCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** A table skeleton with configurable rows and columns. */
export function TableSkeleton({
  rows = 5,
  cols = 4,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <Card noPadding>
      <div className="vritti-section-header">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-6 w-16 !rounded-full" />
      </div>
      <div className="overflow-x-auto">
        <table className="vritti-table">
          <thead>
            <tr>
              {Array.from({ length: cols }).map((_, i) => (
                <th key={i} className="px-5 py-3">
                  <Skeleton className="h-3 w-16" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, row) => (
              <tr key={row}>
                {Array.from({ length: cols }).map((_, col) => (
                  <td key={col} className="px-5 py-3">
                    <Skeleton
                      className={`h-4 ${col === 0 ? "w-12" : col === 1 ? "w-20" : "w-16"}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** A chart-area skeleton. */
export function ChartSkeleton({ className = "h-64" }: { className?: string }) {
  return (
    <Card className={`p-5 ${className}`}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-6 w-20 !rounded-full" />
      </div>
      <div className="mt-4 flex h-[calc(100%-2rem)] items-end gap-2">
        {[40, 65, 50, 80, 60, 75, 45, 70, 55, 85, 60, 72].map((h, i) => (
          <div key={i} className="flex-1">
            <div className="skeleton w-full" style={{ height: `${h}%` }} />
          </div>
        ))}
      </div>
    </Card>
  );
}
