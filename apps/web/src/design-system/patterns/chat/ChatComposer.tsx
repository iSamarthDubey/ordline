"use client";
import { copy } from "@/config/copy";


import { useId, useRef, type ReactNode, type RefObject } from "react";
import { Textarea } from "../../components/TextArea";
import { ChatSendButton } from "./ChatSendButton";
import { composerStyles as styles } from "./chat.variants";

export type ChatComposerProps = {
  value: string; onChange: (value: string) => void; onSend: () => void; onStop: () => void;
  busy: boolean; disabled?: boolean; sendDisabled?: boolean; maxLength?: number; leftActions?: ReactNode;
  rightActions?: ReactNode; info?: ReactNode; placeholder?: string;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
};

/** Controlled input + composable toolbar slots, independent of any AI SDK or store. */
export function ChatComposer({ value, onChange, onSend, onStop, busy, disabled = false, sendDisabled = false,
  maxLength = 4000, leftActions, rightActions, info, placeholder = copy.chatComposerAskAboutYourWorkspace, inputRef,
}: ChatComposerProps) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textarea = inputRef ?? internalRef;
  const hintId = useId();
  const send = () => { if (!busy && !disabled && !sendDisabled && value.trim()) onSend(); };
  return <form className={styles.root} aria-label={copy.chatComposerSendAMessage} onSubmit={(event) => { event.preventDefault(); send(); }}>
    <div className={styles.field}>
      <Textarea ref={textarea} variant="unstyled" className={styles.input} rows={1} value={value} maxLength={maxLength}
        disabled={disabled} readOnly={busy} aria-label={copy.chatComposerMessageToAssistant} aria-describedby={hintId} placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
        }} />
      <div className={styles.toolbar}>
        <div>{leftActions}</div>
        <div className={styles.actions}>
          {value.length >= maxLength - 500 && <span className={styles.counter}>{value.length}/{maxLength}</span>}
          {rightActions}
          <ChatSendButton busy={busy} disabled={disabled || sendDisabled || !value.trim()} onStop={() => { onStop(); textarea.current?.focus({ preventScroll: true }); }} />
        </div>
      </div>
    </div>
    <div className={styles.footer}>
      <span id={hintId}>{copy.chatComposerEnterToSendShiftEnterForANew}</span>
      {info}
    </div>
  </form>;
}
