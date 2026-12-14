import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

type SectionProps = {
  children: ReactNode;
  /** Narrow container (768px) — for prose, terms, etc. */
  narrow?: boolean;
  /** Wide container (1440px) — for feature grids, pricing. */
  wide?: boolean;
  /** Custom className for overrides. */
  className?: string;
  /** HTML id for anchor linking. */
  id?: string;
};

/**
 * Marketing page section — Vritti Design System.
 *
 * Handles section padding + responsive container width.
 * Eliminates the copy-pasted `px-4 py-24 sm:px-6 lg:px-8 mx-auto max-w-7xl` pattern.
 *
 * Usage:
 *   <Section>Default 1280px container</Section>
 *   <Section narrow>768px container for text content</Section>
 *   <Section wide>1440px container for large grids</Section>
 */
export function Section({
  children,
  narrow,
  wide,
  className,
  id,
}: SectionProps) {
  return (
    <section
      id={id}
      className={cn(
        "px-4 py-20 sm:px-6 lg:px-8",
        className,
      )}
    >
      <div
        className={cn(
          "mx-auto",
          narrow ? "max-w-3xl" : wide ? "max-w-[90rem]" : "max-w-7xl",
        )}
      >
        {children}
      </div>
    </section>
  );
}
