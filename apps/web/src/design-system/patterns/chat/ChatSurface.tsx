import type { ReactNode } from "react";
import styles from "./chat.module.css";

export function ChatSurface({ toolbar, children }: { toolbar?: ReactNode; children: ReactNode }) {
  return <div className={styles.surface}>
    {toolbar && <div className={styles.toolbar}>{toolbar}</div>}
    {children}
  </div>;
}
