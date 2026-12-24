"use client";

import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  History,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  Badge,
  Button,
  Card,
  CodeBadge,
  FileUploadTrigger,
  HStack,
  IconButton,
  Stack,
  Text,
  Textarea,
} from "@/design-system";
import {
  AssistantPanel,
  ChatComposer,
  ChatMessage,
  ChatTranscript,
  ChatWelcome,
  ConversationList,
  type ChatSuggestion,
} from "@/design-system/patterns/chat";
import { BYOK_PROVIDERS, readByokStore } from "@/lib/api/byok";
import { extractPdfText, streamCopilotRag, type RagCandidate } from "@/modules/workbench/api";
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
  {
    id: workbenchCopy.copilotPromptTds194,
    title: workbenchCopy.copilotSuggestionTdsTitle,
    description: workbenchCopy.copilotSuggestionTdsDesc,
    icon: <FileText size={16} aria-hidden="true" />,
  },
];

const FOLLOW_UPS = [
  workbenchCopy.copilotFollowUp3cd,
  workbenchCopy.copilotFollowUpExceptions,
  workbenchCopy.copilotFollowUpDraftEmail,
] as const;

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

function subscribeStorage(notify: () => void): () => void {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}

function getActiveModelSnapshot(): string {
  const byok = readByokStore();
  const provider = BYOK_PROVIDERS.find((p) => p.id === byok.activeProviderId);
  const model = byok.activeProviderId ? byok.providers[byok.activeProviderId]?.model : "";
  if (provider && model) return `${provider.label} · ${model}`;
  if (provider) return provider.label;
  return workbenchCopy.copilotServerModelLabel;
}

export function CopilotDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeClient, activeClientId, copilotRequest } = useClientWorkspace();
  const [width, setWidth] = useState<number | null>(440);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [openSourcesMsgId, setOpenSourcesMsgId] = useState<string | null>(null);
  const [highlightedCite, setHighlightedCite] = useState<{ msgId: string; index: number } | null>(
    null,
  );
  const [editingMsg, setEditingMsg] = useState<{ id: string; text: string } | null>(null);
  const [attachment, setAttachment] = useState<{ name: string; text: string } | null>(null);
  const [attaching, setAttaching] = useState(false);
  const activeModelLabel = useSyncExternalStore(
    subscribeStorage,
    getActiveModelSnapshot,
    () => workbenchCopy.copilotServerModelLabel,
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

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1500);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  };

  const handleNewChat = () => {
    handleStop();
    setShowHistory(false);
    setOpenSourcesMsgId(null);
    setInput("");
    commitStore({ ...store, activeThreadId: null });
  };

  const handleSelectThread = (id: string) => {
    handleStop();
    setShowHistory(false);
    setOpenSourcesMsgId(null);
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

  const handleAttachFile = async (file: File | undefined) => {
    if (!file) return;
    setAttaching(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".pdf") || /\.(png|jpe?g|webp)$/i.test(lower)) {
        const res = await extractPdfText(file);
        setAttachment({ name: file.name, text: res.masked_text.slice(0, 6000) });
      } else {
        const raw = await file.text();
        setAttachment({ name: file.name, text: raw.slice(0, 6000) });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : workbenchCopy.copilotUnavailable;
      setAttachment({ name: file.name, text: `[Extraction failed: ${msg}]` });
    } finally {
      setAttaching(false);
    }
  };

  const handleSend = useCallback(async (overrideQuery?: string, truncateBeforeId?: string) => {
    const rawQuery = (overrideQuery ?? input).trim();
    if (!rawQuery || busy) return;
    const activeAttachment = overrideQuery ? null : attachment;
    const displayQuery = activeAttachment
      ? `${rawQuery}\n\n[Attached: ${activeAttachment.name}]`
      : rawQuery;
    const llmQuery = activeAttachment
      ? `[Attached Document: ${activeAttachment.name}]\n${activeAttachment.text}\n\nUser Question: ${rawQuery}`
      : rawQuery;
    if (!overrideQuery) {
      setInput("");
      setAttachment(null);
    }
    setEditingMsg(null);
    setShowHistory(false);

    const now = new Date().toISOString();
    const userMsg: Message = {
      id: `u-${crypto.randomUUID()}`,
      role: "user",
      timestamp: now,
      content: displayQuery,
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
    const baseMessages = currentThread?.messages ?? [];
    const cutIdx = truncateBeforeId ? baseMessages.findIndex((m) => m.id === truncateBeforeId) : -1;
    const priorMessages = cutIdx >= 0 ? baseMessages.slice(0, cutIdx) : baseMessages;
    const history = priorMessages
      .filter((m) => m.content.trim())
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    const updatedWithUser: CopilotThread = {
      id: threadId,
      title: currentThread?.title || makeTitle(rawQuery),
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
        llmQuery,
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
  }, [activeClientId, attachment, busy, input]);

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
                onSelect={(prompt) => void handleSend(prompt)}
              />
            ) : (
              <Stack gap={3}>
                {messages.map((msg, msgIdx) => {
                  const candidates = msg.candidates ?? [];
                  const sourcesOpen = openSourcesMsgId === msg.id;
                  const isLastAssistant =
                    msg.role === "assistant" && msgIdx === messages.length - 1;
                  const prevUserMsg = isLastAssistant
                    ? [...messages.slice(0, msgIdx)].reverse().find((m) => m.role === "user")
                    : undefined;
                  return (
                    <ChatMessage
                      key={msg.id}
                      role={msg.role}
                      timestamp={msg.timestamp}
                      actions={
                        msg.role === "assistant" ? (
                          <HStack gap={1} align="center">
                            {msg.score !== undefined && (
                              <Badge variant={msg.score >= 0.7 ? "success" : "warning"}>
                                {msg.groundedViaLlm
                                  ? workbenchCopy.copilotGroundedBadge
                                  : workbenchCopy.copilotEvidenceBadge}
                              </Badge>
                            )}
                            {msg.content && (
                              <IconButton
                                label={
                                  copiedId === msg.id
                                    ? workbenchCopy.copilotCopiedAction
                                    : workbenchCopy.copilotCopyAction
                                }
                                icon={copiedId === msg.id ? <Check size={14} /> : <Copy size={14} />}
                                onClick={() => handleCopy(msg.id, msg.content)}
                              />
                            )}
                            {isLastAssistant && prevUserMsg && !busy && (
                              <IconButton
                                label={workbenchCopy.copilotRegenerateAction}
                                icon={<RotateCcw size={14} />}
                                onClick={() => void handleSend(prevUserMsg.content, prevUserMsg.id)}
                              />
                            )}
                          </HStack>
                        ) : !busy && editingMsg?.id !== msg.id ? (
                          <IconButton
                            label={workbenchCopy.copilotEditPromptAction}
                            icon={<Pencil size={13} />}
                            onClick={() => setEditingMsg({ id: msg.id, text: msg.content })}
                          />
                        ) : undefined
                      }
                    >
                      {msg.role === "user" && editingMsg?.id === msg.id ? (
                        <Stack gap={2}>
                          <Textarea
                            rows={2}
                            value={editingMsg.text}
                            onChange={(e) =>
                              setEditingMsg({ id: msg.id, text: e.target.value })
                            }
                          />
                          <HStack gap={2} justify="end">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingMsg(null)}
                            >
                              {workbenchCopy.copilotCancelAction}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              disabled={!editingMsg.text.trim()}
                              onClick={() => void handleSend(editingMsg.text, msg.id)}
                            >
                              {workbenchCopy.copilotSaveResendAction}
                            </Button>
                          </HStack>
                        </Stack>
                      ) : msg.content ? (
                        <MarkdownRenderer
                          content={msg.content}
                          onCitationClick={
                            candidates.length > 0
                              ? (index) => {
                                  setOpenSourcesMsgId(msg.id);
                                  setHighlightedCite({ msgId: msg.id, index });
                                }
                              : undefined
                          }
                        />
                      ) : (
                        <HStack gap={2} align="center">
                          <span
                            className="inline-block size-2 animate-pulse rounded-full bg-brand-500"
                            aria-hidden="true"
                          />
                          <Text variant="bodySm" tone="muted">
                            {workbenchCopy.copilotThinking}
                          </Text>
                        </HStack>
                      )}
                      {candidates.length > 0 && (
                        <Stack gap={2}>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setOpenSourcesMsgId(sourcesOpen ? null : msg.id)}
                          >
                            <HStack gap={1} align="center">
                              <BookOpen size={13} aria-hidden="true" />
                              <span>{workbenchCopy.copilotUsedSources(candidates.length)}</span>
                              {sourcesOpen ? (
                                <ChevronUp size={13} aria-hidden="true" />
                              ) : (
                                <ChevronDown size={13} aria-hidden="true" />
                              )}
                            </HStack>
                          </Button>
                          {sourcesOpen && (
                            <Stack gap={2}>
                              {candidates.map((cand, idx) => {
                                const isHighlighted =
                                  highlightedCite?.msgId === msg.id &&
                                  highlightedCite.index === idx;
                                return (
                                  <Card key={`${msg.id}-src-${cand.chunk_id}`}>
                                    <Stack gap={1}>
                                      <HStack justify="between" align="center" gap={2} wrap>
                                        <CodeBadge>{`[${idx + 1}] ${cand.source_name}`}</CodeBadge>
                                        {isHighlighted && (
                                          <Badge variant="success">
                                            {`#${idx + 1}`}
                                          </Badge>
                                        )}
                                      </HStack>
                                      <Text variant="caption" tone="muted">
                                        {cand.content}
                                      </Text>
                                    </Stack>
                                  </Card>
                                );
                              })}
                            </Stack>
                          )}
                        </Stack>
                      )}
                      {isLastAssistant && msg.content && !busy && (
                        <HStack gap={1} wrap>
                          {FOLLOW_UPS.map((prompt) => (
                            <Button
                              key={prompt}
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => void handleSend(prompt)}
                            >
                              {prompt}
                            </Button>
                          ))}
                        </HStack>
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
            busy={busy || attaching}
            leftActions={
              <HStack gap={1} wrap align="center">
                <Badge variant="neutral">
                  {activeClient ? activeClient.name : workbenchCopy.copilotScopeAll}
                </Badge>
                <Badge variant="neutral">{activeModelLabel}</Badge>
                {attaching && (
                  <Badge variant="warning">{workbenchCopy.copilotAttachingLabel}</Badge>
                )}
                {attachment && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setAttachment(null)}
                    aria-label={workbenchCopy.copilotRemoveAttachmentAction}
                  >
                    <HStack gap={1} align="center">
                      <FileText size={12} aria-hidden="true" />
                      <span>{attachment.name}</span>
                      <X size={12} aria-hidden="true" />
                    </HStack>
                  </Button>
                )}
              </HStack>
            }
            rightActions={
              <FileUploadTrigger
                accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.txt,.md,.json"
                onFileSelect={(file) => void handleAttachFile(file)}
              >
                <IconButton
                  label={workbenchCopy.copilotAttachFileAction}
                  icon={<Paperclip size={15} />}
                />
              </FileUploadTrigger>
            }
            placeholder={workbenchCopy.copilotPlaceholder}
          />
        </>
      )}
    </AssistantPanel>
  );
}
