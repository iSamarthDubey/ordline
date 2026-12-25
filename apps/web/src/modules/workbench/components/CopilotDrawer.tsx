"use client";

import {
  AlertTriangle,
  BookOpen,
  Calculator,
  ExternalLink,
  FileSpreadsheet,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Box,
  ButtonLink,
  CodeBadge,
  Grid,
  HStack,
  IconButton,
  Input,
  Select,
  Stack,
  Text,
} from "@/design-system";
import {
  AssistantPanel,
  ChatComposer,
  ChatMessage,
  ChatTranscript,
  ChatWelcome,
  type ChatSuggestion,
} from "@/design-system/patterns/chat";
import { askCopilotRag, type RagAskResponse } from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";

type RagCandidate = RagAskResponse["search"]["candidates"][number] & {
  source_title?: string | null;
  context_header?: string | null;
  issuing_authority?: string | null;
  effective_from?: string | null;
  official_url?: string | null;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  timestamp: string;
  content: string;
  score?: number;
  groundedViaLlm?: boolean;
  needsReview?: boolean;
  candidates?: RagCandidate[];
};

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
    icon: <Calculator size={16} aria-hidden="true" />,
  },
  {
    id: workbenchCopy.copilotPromptGstr3b88a,
    title: workbenchCopy.copilotSuggestion3bTitle,
    description: workbenchCopy.copilotSuggestion3bDesc,
    icon: <FileSpreadsheet size={16} aria-hidden="true" />,
  },
];

type ScopeMode = "both" | "statutory_law" | "client_memory";

function resolveScopes(mode: ScopeMode, hasClient: boolean): ("client_memory" | "statutory_law")[] {
  if (!hasClient || mode === "statutory_law") return ["statutory_law"];
  if (mode === "client_memory") return ["client_memory"];
  return ["client_memory", "statutory_law"];
}

export function CopilotDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeClientId, activeClient } = useClientWorkspace();
  const [width, setWidth] = useState<number | null>(440);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [scopeMode, setScopeMode] = useState<ScopeMode>("both");
  const [asOfDate, setAsOfDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [messages, setMessages] = useState<Message[]>([]);

  const effectiveScopeMode: ScopeMode =
    activeClientId === null && scopeMode !== "statutory_law" ? "statutory_law" : scopeMode;

  const handleSend = async () => {
    const query = input.trim();
    if (!query || busy) return;
    setInput("");
    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      timestamp: new Date().toISOString(),
      content: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    try {
      const result = await askCopilotRag(query, activeClientId, {
        scopes: resolveScopes(effectiveScopeMode, activeClientId !== null),
        asOfDate: asOfDate || undefined,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          timestamp: new Date().toISOString(),
          content: result.answer || workbenchCopy.copilotNoEvidence,
          score: result.search.max_score,
          groundedViaLlm: result.grounded_via_llm,
          needsReview: result.search.needs_human_review,
          candidates: result.search.candidates,
        },
      ]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : workbenchCopy.copilotUnavailable;
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          timestamp: new Date().toISOString(),
          content: msg,
        },
      ]);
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
        messages.length > 0 ? (
          <IconButton
            size="sm"
            variant="ghost"
            label={workbenchCopy.copilotClearAction}
            icon={<RotateCcw size={15} aria-hidden="true" />}
            onClick={() => setMessages([])}
          />
        ) : undefined
      }
    >
      <Box className="ca-copilot-toolbar">
        <Stack gap={2}>
          <HStack gap={2} align="center" justify="between" wrap>
            <Text variant="caption" tone="muted">
              {workbenchCopy.copilotGroundingHint}
            </Text>
            {activeClient?.name ? <Badge variant="neutral" dot>{activeClient.name}</Badge> : <Badge variant="warning">{workbenchCopy.noClientSelected}</Badge>}
          </HStack>
          <Grid columns={{ base: 1, sm: 2 }} gap={2}>
            <Select
              size="sm"
              aria-label={workbenchCopy.copilotScopeLabel}
              value={effectiveScopeMode}
              onChange={(e) => setScopeMode(e.target.value as ScopeMode)}
              options={[
                {
                  value: "both",
                  label: workbenchCopy.copilotScopeBoth,
                  disabled: activeClientId === null,
                },
                { value: "statutory_law", label: workbenchCopy.copilotScopeStatutory },
                {
                  value: "client_memory",
                  label: workbenchCopy.copilotScopeClient,
                  disabled: activeClientId === null,
                },
              ]}
            />
            <Input
              size="sm"
              type="date"
              aria-label={workbenchCopy.copilotAsOfLabel}
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
            />
          </Grid>
        </Stack>
      </Box>

      <ChatTranscript
        conversationKey={String(activeClientId ?? "global")}
        userMessageKey={messages.at(-1)?.id}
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
                    <HStack gap={2} wrap align="center">
                      <Badge variant={msg.score >= 0.7 ? "success" : "warning"}>
                        {`${msg.groundedViaLlm ? workbenchCopy.copilotGroundedBadge : workbenchCopy.copilotEvidenceBadge} · ${msg.score.toFixed(2)}`}
                      </Badge>
                      {msg.needsReview && (
                        <Badge variant="warning" dot>
                          {workbenchCopy.copilotReviewBadge}
                        </Badge>
                      )}
                    </HStack>
                  ) : undefined
                }
              >
                <Stack gap={3}>
                  <MarkdownRenderer content={msg.content} />
                  {msg.candidates && msg.candidates.length > 0 && (
                    <Accordion type="single" collapsible>
                      <AccordionItem value="sources">
                        <AccordionTrigger>
                          <HStack gap={2} align="center">
                            <BookOpen size={14} aria-hidden="true" />
                            <Text variant="caption">
                              {`${workbenchCopy.copilotSourcesTitle} (${msg.candidates.length})`}
                            </Text>
                          </HStack>
                        </AccordionTrigger>
                        <AccordionContent>
                          <Stack gap={2}>
                            {msg.candidates.map((cand, idx) => (
                              <Box key={`${cand.chunk_id}-${idx}`} className="ca-citation-card">
                                <Stack gap={2}>
                                  <HStack justify="between" align="center" wrap gap={2}>
                                    <HStack gap={2} align="center" wrap>
                                      <CodeBadge>{`[${idx + 1}]`}</CodeBadge>
                                      <Badge
                                        variant={
                                          cand.scope === "statutory_law" ? "info" : "neutral"
                                        }
                                      >
                                        {cand.scope}
                                      </Badge>
                                    </HStack>
                                    <Badge variant="neutral">
                                      {(cand.rerank_score ?? cand.rrf_score).toFixed(2)}
                                    </Badge>
                                  </HStack>
                                  <Text variant="label">
                                    {cand.source_title || cand.source_name}
                                  </Text>
                                  {cand.context_header && (
                                    <Text variant="caption" tone="muted">
                                      {cand.context_header}
                                    </Text>
                                  )}
                                  <Box className="ca-citation-excerpt">{cand.content}</Box>
                                  <HStack justify="between" align="center" wrap gap={2}>
                                    <Text variant="caption" tone="muted">
                                      {`${workbenchCopy.copilotAuthorityPrefix}: ${cand.issuing_authority ?? "-"} · ${workbenchCopy.copilotEffectivePrefix}: ${cand.effective_from ?? "-"}`}
                                    </Text>
                                    {cand.official_url && (
                                      <ButtonLink variant="ghost" size="sm">
                                        <a
                                          href={cand.official_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                        >
                                          <ExternalLink size={12} aria-hidden="true" />
                                          {workbenchCopy.copilotOpenSource}
                                        </a>
                                      </ButtonLink>
                                    )}
                                  </HStack>
                                </Stack>
                              </Box>
                            ))}
                          </Stack>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  )}
                  {msg.needsReview && !msg.candidates?.length && (
                    <HStack gap={2} align="center">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <Text variant="caption" tone="muted">
                        {workbenchCopy.copilotNoEvidence}
                      </Text>
                    </HStack>
                  )}
                </Stack>
              </ChatMessage>
            ))}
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
    </AssistantPanel>
  );
}
