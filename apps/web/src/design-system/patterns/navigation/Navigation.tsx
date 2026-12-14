"use client";
import { copy } from "@/config/copy";

import { useId, useState, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from "react";
import { Slot } from "radix-ui";
import { Tooltip } from "../../components/Tooltip";
import { Button } from "../../components/Button";
import { IconButton } from "../../components/IconButton";
import { Popover } from "../../components/Popover";
import { ChevronDown } from "lucide-react";
import styles from "./navigation.module.css";
import { activeNavigationHref } from "./route";

type NavigationDestination = { label: string; href: string; icon: ReactNode; children?: NavigationDestination[] };
export type NavigationSection = { label: string; items: NavigationDestination[] };
export function NavigationList({ groups, pathname, collapsed = false, onNavigate, renderLink, id, root = "/dashboard", label = copy.navigationDashboardNavigation }: {
  groups: NavigationSection[]; pathname: string; collapsed?: boolean; onNavigate?: () => void; id?: string; root?: string;
  renderLink: (href: string, content: ReactNode) => ReactElement; label?: string;
}) {
  const active = activeNavigationHref(pathname, groups.flatMap((group) => group.items.flatMap((item) =>
    [item.href, ...(item.children?.map((child) => child.href) ?? [])])), root);
  return <nav id={id} aria-label={label}>
    {groups.length === 0 && <p className="text-sm text-text-3">{copy.navigationNoAccessiblePagesAvailable}</p>}
    {groups.map((group) => <NavigationGroup key={group.label} label={group.label} collapsed={collapsed}>
      {group.items.map((item) => <li key={item.href}>
        {item.children?.length ? <NavigationBranch item={item} active={active}
          collapsed={collapsed} onNavigate={onNavigate} renderLink={renderLink} /> :
        <NavigationLink label={item.label} active={active === item.href} collapsed={collapsed} onNavigate={onNavigate}>
          {renderLink(item.href, <NavigationItemContent label={item.label} icon={item.icon} collapsed={collapsed} />)}
        </NavigationLink>}
      </li>)}
    </NavigationGroup>)}
  </nav>;
}

function NavigationBranch({ item, active, collapsed, onNavigate, renderLink }: {
  item: NavigationDestination; active: string | null; collapsed: boolean; onNavigate?: () => void;
  renderLink: (href: string, content: ReactNode) => ReactElement;
}) {
  const childActive = item.children?.some((child) => child.href === active) ?? false;
  const branchActive = childActive || active === item.href;
  const [disclosure, setDisclosure] = useState({ route: active, expanded: branchActive });
  // Entering a branch reveals the current destination without remounting every
  // branch (which discarded manually expanded sections on each navigation).
  const expanded = disclosure.route !== active && branchActive ? true : disclosure.expanded;
  const [popoverOpen, setPopoverOpen] = useState(false);
  const id = useId();
  const destinations = collapsed ? [item, ...(item.children ?? [])] : item.children ?? [];
  const links = <ul id={id} className={collapsed ? styles.list : styles.children}>
    {destinations.map((child) => <li key={child.href}>
      <NavigationLink label={child.label} active={active === child.href} onNavigate={() => {
        setPopoverOpen(false); onNavigate?.();
      }}>{renderLink(child.href, <NavigationItemContent label={child.label} icon={child.icon} />)}</NavigationLink>
    </li>)}
  </ul>;
  if (collapsed) return <Popover open={popoverOpen} onOpenChange={setPopoverOpen} side="right" label={`${item.label} navigation`}
    trigger={<Button variant="ghost" className={styles.link} data-collapsed data-active={childActive || active === item.href || undefined}
      aria-label={`${item.label} navigation`}>
      <NavigationItemContent label={item.label} icon={item.icon} collapsed />
    </Button>}>
    <p className={styles.groupLabel}>{item.label}</p>{links}
  </Popover>;
  return <>
    <div className={styles.branchRow}>
      <NavigationLink label={item.label} active={active === item.href} activeContext={childActive} onNavigate={onNavigate}>
        {renderLink(item.href, <NavigationItemContent label={item.label} icon={item.icon} />)}
      </NavigationLink>
      <IconButton label={`${expanded ? "Collapse" : "Expand"} ${item.label} sections`} icon={<ChevronDown />}
        aria-expanded={expanded} aria-controls={id} onClick={() => setDisclosure({ route: active, expanded: !expanded })}
        className={styles.branchToggle} data-expanded={expanded || undefined} />
    </div>
    <div hidden={!expanded}>{links}</div>
  </>;
}

/** The router adapter supplies a real anchor; this layer owns interaction style. */
export function NavigationLink({ children, label, active = false, activeContext = false, collapsed = false, onNavigate }: {
  children: ReactElement; label: string; active?: boolean; activeContext?: boolean; collapsed?: boolean; onNavigate?: () => void;
}) {
  const link = <Slot.Root className={styles.link} data-collapsed={collapsed || undefined}
    data-active-context={activeContext || undefined}
    aria-current={active ? "page" : undefined} aria-label={collapsed ? label : undefined} onClick={onNavigate}>
    {children}
  </Slot.Root>;
  return collapsed ? <Tooltip content={label} side="right">{link}</Tooltip> : link;
}
export function NavigationItemContent({ label, icon, collapsed = false }: { label: string; icon: ReactNode; collapsed?: boolean }) {
  return <><span className={styles.icon} aria-hidden>{icon}</span>
    <span className={collapsed ? "sr-only" : styles.label}>{label}</span></>;
}
export function NavigationControl({ label, icon, collapsed = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string; icon: ReactNode; collapsed?: boolean;
}) {
  const control = <button {...props} type="button" className={styles.link}
    data-collapsed={collapsed || undefined} aria-label={collapsed ? label : undefined}>
    <NavigationItemContent label={label} icon={icon} collapsed={collapsed} />
  </button>;
  return collapsed ? <Tooltip content={label} side="right">{control}</Tooltip> : control;
}
export function NavigationGroup({ label, collapsed = false, children }: { label: string; collapsed?: boolean; children: ReactNode }) {
  const id = useId();
  return <section aria-labelledby={id} className={styles.group}>
    <h2 id={id} className={collapsed ? "sr-only" : styles.groupLabel}>{label}</h2>
    <ul className={styles.list}>{children}</ul>
  </section>;
}
