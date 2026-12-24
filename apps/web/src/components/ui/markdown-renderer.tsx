"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

interface MarkdownRendererProps {
  content: string;
  className?: string;
  onCitationClick?: (index: number) => void;
}

export function MarkdownRenderer({ content, className, onCitationClick }: MarkdownRendererProps) {
  const base = content.replace(/<br\s*\/?>/gi, "\n");
  const normalized = onCitationClick
    ? base.replace(/\[(\d+)\](?!\()/g, "[$1](#cite-$1)")
    : base;
  return (
    <div className={cn("max-w-none space-y-2 text-sm leading-relaxed text-text", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith("#cite-") && onCitationClick) {
              const idx = Number.parseInt(href.slice(6), 10) - 1;
              return (
                <button
                  type="button"
                  onClick={() => onCitationClick(idx)}
                  className="mx-0.5 inline-flex cursor-pointer items-center rounded bg-brand-500/15 px-1.5 py-0.5 align-baseline text-[11px] font-semibold text-brand-500 transition-colors hover:bg-brand-500/25"
                >
                  {children}
                </button>
              );
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-brand-500 underline underline-offset-2 hover:opacity-80"
              >
                {children}
              </a>
            );
          },
          h1: ({ children }) => (
            <h1 className="mt-3 mb-1 text-base font-semibold tracking-tight text-text">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-3 mb-1 text-sm font-semibold tracking-tight text-text">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2.5 mb-1 text-sm font-semibold text-text">{children}</h3>
          ),
          p: ({ children }) => <p className="my-1.5 leading-relaxed text-text-2">{children}</p>,
          ul: ({ children }) => (
            <ul className="my-1.5 list-disc space-y-1 pl-5 text-text-2">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-1.5 list-decimal space-y-1 pl-5 text-text-2">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-text">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-border pl-3 text-text-3 italic">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-text">
              {children}
            </code>
          ),
          table: ({ children }) => (
            <div className="my-2 w-full overflow-x-auto rounded-lg border border-border">
              <table className="w-max min-w-full border-collapse text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-surface-2">{children}</thead>,
          th: ({ children }) => (
            <th className="border-b border-border px-2.5 py-1.5 text-left text-xs font-semibold whitespace-nowrap text-text">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="min-w-[100px] border-b border-border/50 px-2.5 py-1.5 align-top text-xs text-text-2">
              {children}
            </td>
          ),
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
