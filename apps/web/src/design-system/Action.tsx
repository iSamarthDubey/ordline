"use client";
import NextLink from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Button, buttonClasses } from "./components/Button";
import { IconButton } from "./components/IconButton";

type ActionProps = Omit<ComponentProps<typeof Button>, "children"> & {
  label: string;
  href?: string;
  endContent?: ReactNode;
  iconOnly?: boolean;
};

/** Product action: an actual link for navigation, the reused button for mutations. */
export function Action({ href, label, variant = "primary", size = "md", className,
  loading, disabled, icon, iconRight, endContent, iconOnly = false, ...props }: ActionProps) {
  if (href) return <NextLink href={href} className={buttonClasses(variant, size, className)}
    aria-disabled={disabled || loading || undefined} aria-busy={loading || undefined}
    tabIndex={disabled || loading ? -1 : undefined} onClick={(event) => {
      if (disabled || loading) event.preventDefault();
    }}>
    {icon}{label}{iconRight ?? endContent}
  </NextLink>;
  const iconVariant = variant === "brand" ? "primary" : variant === "secondary" ? "default" : variant === "danger-ghost" ? "danger" : variant;
  if (iconOnly) return <IconButton {...props} label={label} icon={icon} variant={iconVariant} size={size}
    className={className} loading={loading} disabled={disabled} />;
  return <Button {...props} variant={variant} size={size} className={className} loading={loading}
    disabled={disabled} icon={icon} iconRight={iconRight ?? endContent}>{label}</Button>;
}
