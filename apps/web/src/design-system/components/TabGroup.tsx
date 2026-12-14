"use client";
import { useRef, type ReactNode, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
export type TabDef = { key: string; label: string; count?: number; icon?: ReactNode; disabled?: boolean };
export type TabGroupProps = {
  tabs: readonly TabDef[]; value: string; onChange: (key: string) => void;
  variant?: "pill" | "underline"; size?: "sm" | "md"; className?: string; label?: string;
};
/** Controlled view selector. For associated tab panels, use Tabs/TabsContent. */
export function TabGroup({ tabs, value, onChange, variant = "pill", size = "md", className, label = "View" }: TabGroupProps) {
  const group = useRef<HTMLDivElement>(null);
  const enabled = tabs.filter((tab) => !tab.disabled);
  const active = enabled.some((tab) => tab.key === value) ? value : enabled[0]?.key;
  function navigate(event: KeyboardEvent<HTMLButtonElement>, key: string) {
    const index = enabled.findIndex((tab) => tab.key === key);
    const rtl = group.current && getComputedStyle(group.current).direction === "rtl";
    const step = event.key === "ArrowRight" ? (rtl ? -1 : 1) : event.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0;
    if (!step && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const target = enabled[event.key === "Home" ? 0 : event.key === "End" ? enabled.length - 1 : (index + step + enabled.length) % enabled.length];
    if (!target) return;
    const button = group.current?.querySelector<HTMLButtonElement>(`[data-view-index="${tabs.findIndex((tab) => tab.key === target.key)}"]`);
    button?.focus();
    onChange(target.key);
  }
  return <div ref={group} role="group" aria-label={label} className={cn(variant === "pill" ? "vritti-tab-group" : "flex flex-wrap gap-1 border-b border-edge-default", className)}>
    {tabs.map((tab, index) => <button key={tab.key} type="button" disabled={tab.disabled} data-view-index={index}
      aria-pressed={value === tab.key} tabIndex={active === tab.key ? 0 : -1}
      onClick={() => onChange(tab.key)} onKeyDown={(event) => navigate(event, tab.key)}
      className={cn(variant === "pill" ? "vritti-tab" : "border-b-2 border-transparent px-3 py-2 text-sm text-text-2",
        size === "sm" && "px-3 py-1 text-xs", value === tab.key && (variant === "pill" ? "active" : "border-primary text-text-1"),
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-color)] disabled:opacity-50")}>
      {tab.icon && <span aria-hidden="true" className="mr-1.5">{tab.icon}</span>}{tab.label}
      {tab.count !== undefined && <span className="ml-1.5 rounded-full bg-surface-hover px-1.5 text-xs tabular-nums text-text-2">{tab.count}</span>}
    </button>)}
  </div>;
}
