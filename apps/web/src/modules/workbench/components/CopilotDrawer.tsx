"use client";

import { BookOpen, History, Plus, Scale, Sparkles } from "lucide-react";
import { useState } from "react";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { workbenchCopy } from "@/config/workbench-copy";
import { Badge, IconButton, Stack, Text } from "@/design-system";
import {
  AssistantPanel,
  ChatComposer,
  ChatMessage,
  ChatTranscript,
  ChatWelcome,
  ConversationList,
  type ChatSuggestion,
} from "@/design-system/patterns/chat";
import { askCopilotRag } from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";

type Message = {
  id: string;
  role: "user" | "assistant";
  timestamp: string;
  content: string;
  score?: number;
  groundedViaLlm?: boolean;
};

type CopilotThread = {
  id: string;
  title: string;
  updatedAt: string;
  clientId: number | null;
  messages: Message[];
};

type CopilotStore = {
  activeThreadId: string | null;
  threads: CopilotThread[];
};

const COPILOT_STORAGE_KEY = "ordline.copilot.threads";

const SUGGESTIONS: ChatSuggestion[] = [
  {
    id: workbenchCopy.copilotPromptGst175,
    title: workbenchCopy.copilotSuggestionGstTitle,
    description: workbenchCopy.copilotSuggestionGstDesc,
    icon: <Scale size={16} aria-hidden="true" />,
  },
  {
    id: workbenchCopy.copilotPromptMsme43bh,
    title: workbenchCopy.copilotSuggestionMsmeTitle,
    description: workbenchCopy.copilotSuggestionMsmeDesc,
    icon: <BookOpen size={16} aria-hidden="true" />,
  },
];

function readCopilotStore(): CopilotStore {
  if (typeof window === "undefined") return { activeThreadId: null, threads: [] };
  try {
    const raw = window.localStorage.getItem(COPILOT_STORAGE_KEY);
    if (!raw) return { activeThreadId: null, threads: [] };
    const parsed = JSON.parse(raw) as Partial<CopilotStore>;
    const threads = Array.isArray(parsed.threads) ? parsed.threads : [];
    const activeThreadId =
      typeof parsed.activeThreadId === "string" ? parsed.activeThreadId : null;
    return { activeThreadId, threads };
  } catch {
    return { activeThreadId: null, threads: [] };
  }
}

function writeCopilotStore(store: CopilotStore): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(COPILOT_STORAGE_KEY, JSON.stringify(store));
}

function makeTitle(query: string): string {
  const clean = query.trim().replace(/\s+/g, " ");
  return clean.length > 44 ? `${clean.slice(0, 44)}...` : clean;
}

export function CopilotDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeClientId } = useClientWorkspace();
  const [width, setWidth] = useState<number | null>(480);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [store, setStore] = useState<CopilotStore>(() => readCopilotStore());

  const activeThread = store.threads.find((t) => t.id === store.activeThreadId) ?? null;
  const messages = activeThread?.messages ?? [];

  const commitStore = (next: CopilotStore) => {
    setStore(next);
    writeCopilotStore(next);
  };

  const handleNewChat = () => {
    setShowHistory(false);
    setInput("");
    commitStore({ ...store, activeThreadId: null });
  };

  const handleSelectThread = (id: string) => {
    setShowHistory(false);
    commitStore({ ...store, activeThreadId: id });
  };

  const handleDeleteThread = (id: string) => {
    const remaining = store.threads.filter((t) => t.id !== id);
    const nextActive =
      store.activeThreadId === id ? (remaining[0]?.id ?? null) : store.activeThreadId;
    commitStore({ activeThreadId: nextActive, threads: remaining });
  };

  const handleClearHistory = () => {
    commitStore({ activeThreadId: null, threads: [] });
  };

  const handleSend = async () => {
    const query = input.trim();
    if (!query || busy) return;
    setInput("");
    setShowHistory(false);

    const now = new Date().toISOString();
    const userMsg: Message = {
      id: `u-${crypto.randomUUID()}`,
      role: "user",
      timestamp: now,
      content: query,
    };

    const threadId = activeThread?.id ?? `t-${crypto.randomUUID()}`;
    const priorMessages = activeThread?.messages ?? [];
    const history = priorMessages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    const updatedWithUser: CopilotThread = {
      id: threadId,
      title: activeThread?.title || makeTitle(query),
      updatedAt: now,
      clientId: activeClientId ?? null,
      messages: [...priorMessages, userMsg],
    };
    const nextThreads = [
      updatedWithUser,
      ...store.threads.filter((t) => t.id !== threadId),
    ].slice(0, 30);
    commitStore({ activeThreadId: threadId, threads: nextThreads });
    setBusy(true);

    try {
      const result = await askCopilotRag(query, activeClientId, history);
      const assistantMsg: Message = {
        id: `a-${crypto.randomUUID()}`,
        role: "assistant",
        timestamp: new Date().toISOString(),
        content: result.answer || workbenchCopy.copilotNoEvidence,
        score: result.search.max_score,
        groundedViaLlm: result.grounded_via_llm,
      };
      const latest = readCopilotStore();
      commitStore({
        activeThreadId: threadId,
        threads: latest.threads.map((t) =>
          t.id === threadId
            ? { ...t, updatedAt: assistantMsg.timestamp, messages: [...t.messages, assistantMsg] }
            : t,
        ),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : workbenchCopy.copilotUnavailable;
      const errMsg: Message = {
        id: `e-${crypto.randomUUID()}`,
        role: "assistant",
        timestamp: new Date().toISOString(),
        content: msg,
      };
      const latest = readCopilotStore();
      commitStore({
        activeThreadId: threadId,
        threads: latest.threads.map((t) =>
          t.id === threadId
            ? { ...t, updatedAt: errMsg.timestamp, messages: [...t.messages, errMsg] }
            : t,
        ),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AssistantPanel
      open={open}
      onClose={onClose}
      title={workbenchCopy.copilotTitle}
      titleIcon={<Sparkles size={16} aria-hidden="true" />}
      width={width}
      onWidthChange={setWidth}
      actions={
        <>
          <IconButton
            label={workbenchCopy.copilotHistoryAction}
            icon={<History size={16} />}
            onClick={() => setShowHistory((prev) => !prev)}
          />
          <IconButton
            label={workbenchCopy.copilotNewChatAction}
            icon={<Plus size={16} />}
            onClick={handleNewChat}
          />
        </>
      }
    >
      {showHistory ? (
        <ConversationList
          items={store.threads.map((t) => ({ id: t.id, title: t.title, updatedAt: t.updatedAt }))}
          activeId={store.activeThreadId}
          onSelect={handleSelectThread}
          onNew={handleNewChat}
          onDelete={(item) => handleDeleteThread(item.id)}
          onClear={handleClearHistory}
        />
      ) : (
        <>
          <ChatTranscript
            conversationKey={store.activeThreadId ?? String(activeClientId ?? "new")}
            userMessageKey={messages.filter((m) => m.role === "user").at(-1)?.id}
            busy={busy}
          >
            {messages.length === 0 ? (
              <ChatWelcome
                compact
                icon={<Sparkles size={24} aria-hidden="true" />}
                title={workbenchCopy.copilotWelcomeTitle}
                description={workbenchCopy.copilotWelcomeBody}
                suggestions={SUGGESTIONS}
                onSelect={(prompt) => setInput(prompt)}
              />
            ) : (
              <Stack gap={3}>
                {messages.map((msg) => (
                  <ChatMessage
                    key={msg.id}
                    role={msg.role}
                    timestamp={msg.timestamp}
                    actions={
                      msg.score !== undefined ? (
                        <Badge variant={msg.score >= 0.7 ? "success" : "warning"}>
                          {`${msg.groundedViaLlm ? workbenchCopy.copilotGroundedBadge : workbenchCopy.copilotEvidenceBadge} · ${msg.score.toFixed(2)}`}
                        </Badge>
                      ) : undefined
                    }
                  >
                    <MarkdownRenderer content={msg.content} />
                  </ChatMessage>
                ))}
                {busy && (
                  <ChatMessage role="assistant" timestamp={new Date().toISOString()}>
                    <Text variant="bodySm" tone="muted">
                      {workbenchCopy.copilotThinking}
                    </Text>
                  </ChatMessage>
                )}
              </Stack>
            )}
          </ChatTranscript>
          <ChatComposer
            value={input}
            onChange={setInput}
            onSend={() => void handleSend()}
            onStop={() => setBusy(false)}
            busy={busy}
            placeholder={workbenchCopy.copilotPlaceholder}
          />
        </>
      )}
    </AssistantPanel>
  );
}
