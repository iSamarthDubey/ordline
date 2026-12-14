import { cn } from "@/lib/utils";

type SectionHeaderProps = {
  /** Section title (the h2). */
  title: string;
  /** Optional subtitle below the title. */
  subtitle?: string;
  /** Label above the title (e.g., "FEATURES", "PRICING"). */
  label?: string;
  /** Alignment — center (default) or left. */
  align?: "center" | "left";
  className?: string;
};

/**
 * Marketing section heading — Vritti Design System.
 *
 * Replaces the copy-pasted `text-center h2 + p` pattern.
 *
 * Usage:
 *   <SectionHeader title="Features" subtitle="Everything you need." />
 *   <SectionHeader label="PRICING" title="Simple, Transparent Pricing" align="left" />
 */
export function SectionHeader({
  title,
  subtitle,
  label,
  align = "center",
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "mb-12",
        align === "center" ? "text-center" : "text-left",
        className,
      )}
    >
      {label && (
        <span className="mb-3 inline-block text-xs font-semibold uppercase tracking-widest text-brand-500">
          {label}
        </span>
      )}
      <h2 className="text-2xl font-bold tracking-tight text-text-1 sm:text-3xl lg:text-4xl">
        {title}
      </h2>
      {subtitle && (
        <p
          className={cn(
            "mt-4 text-base text-text-3 sm:text-lg",
            align === "center" && "mx-auto max-w-2xl",
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
