
import { copy } from "@/config/copy";
import type { ReactNode } from "react";
import styles from "./chat.module.css";

export function ChatMessage({ role, timestamp, children, actions }: {
  role: "user" | "assistant"; timestamp: string; children: ReactNode; actions?: ReactNode;
}) {
  return <article className={styles.message} data-role={role} aria-label={role === "user" ? copy.chatMessageYourMessage : copy.chatMessageAssistantMessage}>
    <div className={styles.messageMeta}>
      <span>{role === "user" ? copy.seniorYou : copy.seniorTitle}</span>
      <time dateTime={timestamp}>{new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
      {actions}
    </div>
    <div className={styles.messageBody}>{children}</div>
  </article>;
}
