"use client";
import type { ReactElement, ReactNode } from "react";
import { Slot } from "radix-ui";
import { activeNavigationHref } from "./route";

/** Route links look like tabs but retain native link semantics and browser history. */
export function PageNavigation({ label, pathname, root, items, renderLink }: {
  label: string; pathname: string; root: string;
  items: { label: string; href: string; icon?: ReactNode }[];
  renderLink: (href: string, content: ReactNode) => ReactElement;
}) {
  const active = activeNavigationHref(pathname, items.map((item) => item.href), root);
  return <nav aria-label={label}>
    <ul className="vritti-tab-group flex-wrap list-none m-0">
      {items.map((item) => <li key={item.href}>
        <Slot.Root className="vritti-tab flex items-center gap-2" data-active={active === item.href}
          aria-current={active === item.href ? "page" : undefined}>
          {renderLink(item.href, <>{item.icon && <span aria-hidden className="flex shrink-0 [&>svg]:size-4">{item.icon}</span>}{item.label}</>)}
        </Slot.Root>
      </li>)}
    </ul>
  </nav>;
}
