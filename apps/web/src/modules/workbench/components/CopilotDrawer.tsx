"use client";

import { BookOpen, History, Plus, Scale, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { workbenchCopy } from "@/config/workbench-copy";
import { Badge, Button, Card, CodeBadge, HStack, IconButton, Stack, Text } from "@/design-system";
import {
  AssistantPanel,
  ChatComposer,
  ChatMessage,
  ChatTranscript,
  ChatWelcome,
  ConversationList,
  type ChatSuggestion,
} from "@/design-system/patterns/chat";
import { streamCopilotRag, type RagCandidate } from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";

type Message = {
  id: string;
  role: "user" | "assistant";
  timestamp: string;
  content: string;
  score?: number;
  groundedViaLlm?: boolean;
  candidates?: RagCandidate[];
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
  const { activeClientId, copilotRequest } = useClientWorkspace();
  const [width, setWidth] = useState<number | null>(480);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedCitation, setExpandedCitation] = useState<{ msgId: string; index: number } | null>(
    null,
  );
  const [store, setStore] = useState<CopilotStore>(() => readCopilotStore());
  const abortRef = useRef<AbortController | null>(null);
  const handledRequestRef = useRef<string | null>(null);

  const activeThread = store.threads.find((t) => t.id === store.activeThreadId) ?? null;
  const messages = activeThread?.messages ?? [];

  const commitStore = (next: CopilotStore) => {
    setStore(next);
    writeCopilotStore(next);
  };

  const patchAssistantMessage = (
    threadId: string,
    assistantId: string,
    updater: (msg: Message) => Message,
  ) => {
    setStore((prev) => {
      const next: CopilotStore = {
        ...prev,
        threads: prev.threads.map((t) =>
          t.id === threadId
            ? {
                ...t,
                updatedAt: new Date().toISOString(),
                messages: t.messages.map((m) => (m.id === assistantId ? updater(m) : m)),
              }
            : t,
        ),
      };
      writeCopilotStore(next);
      return next;
    });
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  };

  const handleNewChat = () => {
    handleStop();
    setShowHistory(false);
    setExpandedCitation(null);
    setInput("");
    commitStore({ ...store, activeThreadId: null });
  };

  const handleSelectThread = (id: string) => {
    handleStop();
    setShowHistory(false);
    setExpandedCitation(null);
    commitStore({ ...store, activeThreadId: id });
  };

  const handleDeleteThread = (id: string) => {
    const remaining = store.threads.filter((t) => t.id !== id);
    const nextActive =
      store.activeThreadId === id ? (remaining[0]?.id ?? null) : store.activeThreadId;
    commitStore({ activeThreadId: nextActive, threads: remaining });
  };

  const handleClearHistory = () => {
    handleStop();
    commitStore({ activeThreadId: null, threads: [] });
  };

  const handleSend = useCallback(async (overrideQuery?: string) => {
    const query = (overrideQuery ?? input).trim();
    if (!query || busy) return;
    if (!overrideQuery) setInput("");
    setShowHistory(false);

    const now = new Date().toISOString();
    const userMsg: Message = {
      id: `u-${crypto.randomUUID()}`,
      role: "user",
      timestamp: now,
      content: query,
    };
    const assistantId = `a-${crypto.randomUUID()}`;
    const placeholderMsg: Message = {
      id: assistantId,
      role: "assistant",
      timestamp: now,
      content: "",
    };

    const currentStore = readCopilotStore();
    const currentThread = currentStore.threads.find((t) => t.id === currentStore.activeThreadId) ?? null;
    const threadId = currentThread?.id ?? `t-${crypto.randomUUID()}`;
    const priorMessages = currentThread?.messages ?? [];
    const history = priorMessages
      .filter((m) => m.content.trim())
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    const updatedWithUser: CopilotThread = {
      id: threadId,
      title: currentThread?.title || makeTitle(query),
      updatedAt: now,
      clientId: activeClientId ?? null,
      messages: [...priorMessages, userMsg, placeholderMsg],
    };
    const nextThreads = [
      updatedWithUser,
      ...currentStore.threads.filter((t) => t.id !== threadId),
    ].slice(0, 30);
    setStore({ activeThreadId: threadId, threads: nextThreads });
    writeCopilotStore({ activeThreadId: threadId, threads: nextThreads });

    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    try {
      await streamCopilotRag(
        query,
        activeClientId,
        history,
        {
          onEvidence: (search) => {
            patchAssistantMessage(threadId, assistantId, (msg) => ({
              ...msg,
              score: search.max_score,
              candidates: search.candidates,
            }));
          },
          onDelta: (token) => {
            patchAssistantMessage(threadId, assistantId, (msg) => ({
              ...msg,
              content: msg.content + token,
            }));
          },
          onDone: (groundedViaLlm) => {
            patchAssistantMessage(threadId, assistantId, (msg) => ({
              ...msg,
              groundedViaLlm,
              content: msg.content || workbenchCopy.copilotNoEvidence,
            }));
          },
        },
        controller.signal,
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      const errText = error instanceof Error ? error.message : workbenchCopy.copilotUnavailable;
      patchAssistantMessage(threadId, assistantId, (msg) => ({
        ...msg,
        content: msg.content || errText,
      }));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  }, [activeClientId, busy, input]);

  useEffect(() => {
    if (!copilotRequest || copilotRequest.id === handledRequestRef.current || busy) return;
    handledRequestRef.current = copilotRequest.id;
    void handleSend(copilotRequest.prompt);
  }, [copilotRequest, busy, handleSend]);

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
                {messages.map((msg) => {
                  const candidates = msg.candidates ?? [];
                  const activeCite =
                    expandedCitation?.msgId === msg.id
                      ? candidates[expandedCitation.index]
                      : undefined;
                  return (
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
                      {msg.content ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : (
                        <Text variant="bodySm" tone="muted">
                          {workbenchCopy.copilotThinking}
                        </Text>
                      )}
                      {candidates.length > 0 && (
                        <Stack gap={2}>
                          <HStack gap={1} wrap align="center">
                            <Text variant="caption" tone="muted">
                              {`${workbenchCopy.copilotSourcesLabel}:`}
                            </Text>
                            {candidates.map((cand, idx) => {
                              const isOpen =
                                expandedCitation?.msgId === msg.id &&
                                expandedCitation.index === idx;
                              const label = cand.source_name.split("/").slice(-2, -1)[0] || cand.source_name;
                              return (
                                <Button
                                  key={`${msg.id}-src-${cand.chunk_id}`}
                                  type="button"
                                  size="sm"
                                  variant={isOpen ? "primary" : "secondary"}
                                  onClick={() =>
                                    setExpandedCitation(
                                      isOpen ? null : { msgId: msg.id, index: idx },
                                    )
                                  }
                                >
                                  {`[${idx + 1}] ${label}`}
                                </Button>
                              );
                            })}
                          </HStack>
                          {activeCite && (
                            <Card>
                              <Stack gap={1}>
                                <HStack justify="between" align="center" gap={2} wrap>
                                  <CodeBadge>{activeCite.source_name}</CodeBadge>
                                  <Badge variant="neutral">
                                    {(activeCite.rerank_score ?? activeCite.rrf_score).toFixed(2)}
                                  </Badge>
                                </HStack>
                                <Text variant="caption" tone="muted">
                                  {activeCite.content}
                                </Text>
                              </Stack>
                            </Card>
                          )}
                        </Stack>
                      )}
                    </ChatMessage>
                  );
                })}
              </Stack>
            )}
          </ChatTranscript>
          <ChatComposer
            value={input}
            onChange={setInput}
            onSend={() => void handleSend()}
            onStop={handleStop}
            busy={busy}
            placeholder={workbenchCopy.copilotPlaceholder}
          />
        </>
      )}
    </AssistantPanel>
  );
}
