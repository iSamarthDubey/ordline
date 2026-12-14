"use client";
import { Fragment, useRef, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, IconButton } from "../../components";

export type RowAction = { key: string; label: string; icon?: ReactNode; onSelect: () => void;
  destructive?: boolean; separatorBefore?: boolean; disabled?: boolean };

/** Features supply already-authorized actions. The shared menu owns interaction. */
export function RowActions({ label, actions, disabled = false }: { label: string; actions: readonly RowAction[]; disabled?: boolean }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pendingAction = useRef<(() => void) | null>(null);
  if (actions.length === 0) return null;
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><IconButton ref={triggerRef} label={label} disabled={disabled} variant="ghost" size="sm"
      icon={<MoreHorizontal aria-hidden="true" className="h-4 w-4" />} /></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-48" onCloseAutoFocus={(event) => {
      const action = pendingAction.current;
      pendingAction.current = null;
      if (action) {
        event.preventDefault();
        triggerRef.current?.focus();
        action();
      }
    }}>
      {actions.map((action) => <Fragment key={action.key}>
        {action.separatorBefore && <DropdownMenuSeparator />}
        <DropdownMenuItem onSelect={() => {
          // Open subsequent overlays after the menu has released its focus scope.
          // Their return-focus target is the persistent row trigger.
          pendingAction.current = action.onSelect;
        }} disabled={action.disabled} variant={action.destructive ? "destructive" : "default"}>
          {action.icon && <span aria-hidden="true">{action.icon}</span>}{action.label}
        </DropdownMenuItem>
      </Fragment>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
