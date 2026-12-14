"use client";

import { BookOpen, Scale, Sparkles } from "lucide-react";
import { useState } from "react";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { workbenchCopy } from "@/config/workbench-copy";
import { Badge, Stack } from "@/design-system";
import {
  AssistantPanel,
  ChatComposer,
  ChatMessage,
  ChatTranscript,
  ChatWelcome,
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

export function CopilotDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeClientId } = useClientWorkspace();
  const [width, setWidth] = useState<number | null>(400);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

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
      const result = await askCopilotRag(query, activeClientId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          timestamp: new Date().toISOString(),
          content: result.answer || workbenchCopy.copilotNoEvidence,
          score: result.search.max_score,
          groundedViaLlm: result.grounded_via_llm,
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
    >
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
                    <Badge variant={msg.score >= 0.7 ? "success" : "warning"}>
                      {`${msg.groundedViaLlm ? workbenchCopy.copilotGroundedBadge : workbenchCopy.copilotEvidenceBadge} · ${msg.score.toFixed(2)}`}
                    </Badge>
                  ) : undefined
                }
              >
                <MarkdownRenderer content={msg.content} />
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
