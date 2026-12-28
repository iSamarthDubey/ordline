"use client";
import { copy } from "@/config/copy";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./shell.module.css";

export function ShellLayout({ header, sidebar, children, panel, dock, collapsed, pathname }: {
  header: ReactNode; sidebar: ReactNode; children: ReactNode; panel?: ReactNode; dock?: ReactNode; collapsed: boolean; pathname?: string;
}) {
  const contentId = useId();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  const positions = useRef(new Map<string, number>());
  const traversingHistory = useRef(false);
  useEffect(() => {
    const onPopState = () => { traversingHistory.current = window.location.pathname !== previousPath.current; };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  useLayoutEffect(() => {
    if (!pathname || pathname === previousPath.current || !main.current) return;
    main.current.scrollTop = traversingHistory.current ? positions.current.get(pathname) ?? 0 : 0;
    traversingHistory.current = false;
    previousPath.current = pathname;
    // Route transitions have their own content viewport; filters on the same
    // route retain their scroll and focus. Do not pull focus out of a dialog.
    if (!(document.activeElement instanceof Element && document.activeElement.closest('[role="dialog"], [role="alertdialog"]'))) {
      main.current.focus({ preventScroll: true });
    }
  }, [pathname]);
  return <div className={styles.root} data-collapsed={collapsed || undefined}>
    <a className={styles.skipLink} href={`#${contentId}`}>{copy.shellLayoutSkipToMainContent}</a>
    <div className={styles.workspace}>{header}<div className={styles.body}>
      {sidebar}<main ref={main} id={contentId} tabIndex={-1} className={styles.main} onScroll={(event) => {
        if (previousPath.current) positions.current.set(previousPath.current, event.currentTarget.scrollTop);
      }}><div className="main-content-container">{children}</div></main>
    </div></div>{dock}{panel}
  </div>;
}
export function ShellHeader({ leading, context, search, actions }: {
  leading: ReactNode; context?: ReactNode; search: ReactNode; actions: ReactNode;
}) {
  return <header className={styles.header}>
    <div className={styles.identity}><div className={styles.leading}>{leading}</div><div className={styles.context}>{context}</div></div>
    <div className={styles.search}>{search}</div>
    <div className={styles.actions}>{actions}</div>
  </header>;
}
export { styles as shellStyles };
