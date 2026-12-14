import { type ReactNode, type HTMLAttributes, type Ref } from "react";
import { cn } from "@/lib/utils";
import { Heading } from "../typography";

/* ─── Card Variants ─── */
const cardVariants = {
  default:
    "bg-surface-card border border-edge-default rounded-lg shadow-card",
  inset:
    "bg-surface-inset border border-edge-subtle rounded-lg",
  elevated:
    "bg-surface-elevated border border-edge-default rounded-xl shadow-elevated",
  glass:
    "bg-surface-glass backdrop-blur-xl border border-edge-subtle rounded-lg",
} as const;

type CardVariant = keyof typeof cardVariants;

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
  className?: string;
  variant?: CardVariant;
  /** If true, removes padding (for full-bleed content like tables). */
  noPadding?: boolean;
  /** If true, adds hover effect (shadow lift + border strengthen). */
  hover?: boolean;
};

/**
 * Standard card wrapper — Vritti Design System.
 *
 * Usage:
 *   <Card>Content</Card>
 *   <Card variant="glass" hover>Dashboard widget</Card>
 *   <Card noPadding><table>...</table></Card>
 */
export function Card({
  children,
  className,
  variant = "default",
  noPadding = false,
  hover = false,
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={cn(
        cardVariants[variant],
        noPadding ? "" : "p-[var(--space-card)]",
        hover &&
          "transition-all duration-200 hover:shadow-card-hover hover:border-edge-strong",
        className
      )}
    >
      {children}
    </div>
  );
}

/* ─── Card Header ─── */
type CardHeaderProps = {
  headingLevel?: 2 | 3 | 4;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
};

/**
 * Card header with title, optional subtitle, icon, and action slot.
 */
export function CardHeader({
  headingLevel = 2,
  title,
  subtitle,
  icon,
  action,
  className,
}: CardHeaderProps) {
  return (
    <div className={cn("mb-3 flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="flex items-center gap-2">
        {icon && <span className="text-text-3">{icon}</span>}
        <div>
          <Heading level={headingLevel} variant="h3">{title}</Heading>
          {subtitle && <p className="text-xs text-text-3">{subtitle}</p>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
