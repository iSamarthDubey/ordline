
import { copy } from "@/config/copy";
import type { ReactNode } from "react";
import { workspaceStyles as styles } from "./chat.variants";

export function ChatWorkspace({ sidebar, toolbar, children, fullscreen = false }: { sidebar?: ReactNode; toolbar: ReactNode; children: ReactNode; fullscreen?: boolean }) {
  return <section aria-label={copy.chatWorkspaceAskProductWorkspace} className={fullscreen ? styles.fullscreen : styles.root}>
    {sidebar && <aside className={styles.sidebar}>{sidebar}</aside>}
    <div className={styles.content}>
      <header className={styles.toolbar}>{toolbar}</header>
      {children}
    </div>
  </section>;
}
