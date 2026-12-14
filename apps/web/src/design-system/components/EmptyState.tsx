import { type ReactNode } from "react";
import { Inbox } from "lucide-react";

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/**
 * Centered empty state placeholder for tables and lists.
 *
 * Usage:
 *   <EmptyState title="No staff found" description="Add your first team member to get started." />
 *   <EmptyState title="No records" action={<Button size="sm">Create</Button>} />
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-14 text-center ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-inset text-text-4 dark:border-edge-default dark:text-text-3">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="mt-3 text-sm font-medium text-text-1">
        {title}
      </h3>
      {description && (
        <p className="mt-1 max-w-xs text-xs text-text-3">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
