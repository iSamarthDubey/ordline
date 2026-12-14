import { type ReactNode } from "react";
import { HStack, VStack } from "@/design-system/layout";
import { Heading, Text } from "@/design-system/typography";

type PageHeaderProps = {
  /** Page title. */
  title: string;
  /** Optional subtitle below the title. */
  subtitle?: string | ReactNode;
  /** Optional prefix element (icon, avatar) before the title. */
  prefix?: ReactNode;
  /** Right-aligned action slot (buttons, dropdowns, etc). */
  actions?: ReactNode;
  className?: string;
};

export { type PageHeaderProps };

/**
 * Simple page header — Vritti Design System.
 * Used inside TableShell or standalone for guard/error screens.
 */
export function PageHeader({
  title,
  subtitle,
  prefix,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <HStack as="header" align="start" justify="between" wrap gap={4} className={className}>
      <HStack align="center" gap={3} className="min-w-0">
        {prefix}
        <VStack gap={1} className="min-w-0">
          <Heading level={1}>
            {title}
          </Heading>
          {subtitle && (
            <Text as="div" tone="muted">{subtitle}</Text>
          )}
        </VStack>
      </HStack>
      {actions && (
        <HStack align="center" wrap gap={2} className="shrink-0">{actions}</HStack>
      )}
    </HStack>
  );
}
