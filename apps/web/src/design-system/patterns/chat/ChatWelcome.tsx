"use client";
import { copy } from "@/config/copy";


import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "../../components/Button";
import { cn } from "@/lib/utils";
import { welcomeStyles as styles } from "./chat.variants";

export type ChatSuggestion = { id: string; title: string; description: string; icon: ReactNode };
export function ChatWelcome({ compact = false, icon, title, description, suggestions, onSelect, children }: {
  compact?: boolean; icon: ReactNode; title: ReactNode; description: string;
  suggestions: ChatSuggestion[]; onSelect: (id: string) => void;
  children?: ReactNode;
}) {
  return <div className={cn(styles.root, compact ? styles.compact : styles.expanded)}>
    <div className={compact ? styles.mark : "mb-7 flex size-20 items-center justify-center text-brand-500 [&>svg]:size-12"}>{icon}</div>
    {compact && <p className={styles.eyebrow}>{copy.chatWelcomeAskProduct}</p>}
    <h2 className={cn(styles.heading, compact ? "text-2xl" : "max-w-none text-3xl sm:text-4xl")}>{title}</h2>
    <p className={cn(styles.description, !compact && "mb-5 max-w-none")}>{description}</p>
    {children && <div className="w-full text-left">{children}</div>}
    {!!suggestions.length && <div aria-label={copy.chatWelcomeSuggestedQuestions} className={cn(styles.suggestions, compact ? "grid-cols-1" : "mt-4 grid-cols-1 px-4 text-left sm:grid-cols-2 sm:px-5 xl:grid-cols-4")}>
      {suggestions.map((suggestion) => <Button key={suggestion.id} variant="ghost" className={styles.suggestion}
        onClick={() => onSelect(suggestion.id)} aria-label={copy.chatWelcomeDraftQuestion(suggestion.title)}>
        {suggestion.icon}
        <span className="min-w-0 flex-1"><span className="block text-xs font-medium text-text-1">{suggestion.title}</span><span className="mt-1 block text-xs font-normal text-text-4">{suggestion.description}</span></span>
        <ArrowUpRight size={14} className="shrink-0 text-text-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden="true" />
      </Button>)}
    </div>}
    {!!suggestions.length && compact && <p className={styles.hint}>{copy.chatWelcomeChooseAQuestionToEditItBeforeSending}</p>}
  </div>;
}
