import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Grid } from "@/design-system/layout";

type ContentGridProps = {
  children: ReactNode;
  /** Number of columns at large breakpoint. */
  cols?: 2 | 3 | 4;
  /** Enable staggered fade-in animation. */
  stagger?: boolean;
  className?: string;
};

const columns = {
  2: { base: 1, sm: 2 },
  3: { base: 1, sm: 2, lg: 3 },
  4: { base: 1, sm: 2, lg: 4 },
} as const;

/**
 * Responsive content grid — Vritti Design System.
 *
 * Usage:
 *   <ContentGrid cols={3} stagger>
 *     <Card>...</Card>
 *     <Card>...</Card>
 *     <Card>...</Card>
 *   </ContentGrid>
 */
export function ContentGrid({
  children,
  cols = 3,
  stagger = false,
  className,
}: ContentGridProps) {
  return (
    <Grid columns={columns[cols]} gap={6}
      className={cn(
        stagger && "stagger-enter",
        className,
      )}
    >
      {children}
    </Grid>
  );
}
