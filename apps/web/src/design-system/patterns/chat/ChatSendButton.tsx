"use client";
import { copy } from "@/config/copy";


import { ArrowUp, Square } from "lucide-react";
import { Button } from "../../components/Button";
import { composerStyles as styles } from "./chat.variants";

export function ChatSendButton({ busy, disabled, onStop }: { busy: boolean; disabled: boolean; onStop: () => void }) {
  return busy
    ? <Button size="sm" variant="secondary" className={styles.stop} onClick={onStop} icon={<Square size={14} aria-hidden="true" />}>{copy.chatSendButtonStop}</Button>
    : <Button type="submit" size="sm" className={styles.send} aria-label={copy.chatSendButtonSendMessage} disabled={disabled} icon={<ArrowUp size={17} aria-hidden="true" />}><span className="sr-only">{copy.chatSendButtonSend}</span></Button>;
}
