"use client";
import { copy } from "@/config/copy";


import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../../components/Button";
import { cn } from "@/lib/utils";
import styles from "./chat.module.css";

/** Follow new turns; preserve the reader's position when inspecting older messages. */
export function ChatTranscript({ children, conversationKey, userMessageKey, busy = false, contentClassName }: {
  children: ReactNode; conversationKey: string | null; userMessageKey?: string;
  busy?: boolean; contentClassName?: string;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const follow = useRef(true);
  const previous = useRef({ conversationKey, userMessageKey });
  useEffect(() => {
    if (previous.current.conversationKey !== conversationKey || previous.current.userMessageKey !== userMessageKey) follow.current = true;
    previous.current = { conversationKey, userMessageKey };
    if (follow.current && viewport.current) viewport.current.scrollTop = userMessageKey ? viewport.current.scrollHeight : 0;
  }, [children, conversationKey, userMessageKey, busy]);
  return <div className={styles.transcriptContainer}>
    <div ref={viewport} tabIndex={0} className={styles.transcript} role="log" aria-label={copy.chatTranscriptConversation}
      aria-live="polite" aria-relevant="additions" aria-busy={busy} onScroll={(event) => {
        const element = event.currentTarget;
        const canScroll = element.scrollHeight > element.clientHeight + 24;
        follow.current = !canScroll || element.scrollHeight - element.scrollTop - element.clientHeight <= 48;
        setFollowing(follow.current);
      }}>
      <div className={cn(styles.transcriptContent, contentClassName)}>{children}</div>
    </div>
    {!following && !!userMessageKey && <div className={styles.jump}><Button variant="secondary" size="sm" onClick={() => {
      follow.current = true; setFollowing(true);
      if (viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight;
    }}>{copy.chatTranscriptJumpToLatest}</Button></div>}
  </div>;
}
