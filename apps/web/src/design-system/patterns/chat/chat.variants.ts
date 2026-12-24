
import { copy } from "@/config/copy";
import chatStyles from "./chat.module.css";
/** Shared token-based presentation. Business adapters supply data and callbacks. */
export const composerStyles = {
  root: chatStyles.composerRoot,
  field: chatStyles.composerBox,
  input: chatStyles.composerInput,
  toolbar: chatStyles.composerToolbar,
  actions: "flex items-center gap-3",
  mode: "inline-flex items-center gap-1.5 rounded-lg border border-edge-subtle px-2 py-1.5 text-xs text-text-3",
  counter: "text-xs tabular-nums text-text-3",
  stop: "min-h-8 rounded-lg px-2.5 text-xs",
  send: "size-8 min-h-8 rounded-full p-0",
  footer: chatStyles.composerFooter,
} as const;

export const workspaceStyles = {
  root: "flex h-[calc(100dvh-8.5rem)] min-h-96 overflow-hidden rounded-2xl border border-edge-default bg-surface-card",
  fullscreen: "flex h-full min-h-0 w-full overflow-hidden bg-surface-card",
  sidebar: "hidden w-72 shrink-0 border-r border-edge-default bg-surface-inset/30 md:block",
  content: "relative flex min-h-0 min-w-0 flex-1 flex-col",
  toolbar: "pointer-events-none absolute inset-x-0 top-0 z-10 flex min-h-20 items-center justify-between gap-3 px-4 [&>*]:pointer-events-auto sm:px-5",
} as const;

export const welcomeStyles = {
  root: "flex w-full flex-col",
  compact: "px-0 py-3",
  expanded: "items-center py-6 text-center sm:py-10",
  mark: "mb-3 flex size-9 items-center justify-center rounded-xl border border-edge-default bg-surface-inset text-text-2",
  eyebrow: copy.chatVariantsMb3TextXsFontMediumUppercaseTrackingWidestTextText4,
  heading: "max-w-lg font-medium leading-tight tracking-tight text-text-1",
  description: copy.chatVariantsMb7Mt4MaxWMdTextSmLeadingRelaxedTextText3,
  suggestions: "grid w-full gap-2",
  suggestion: "group h-auto min-h-14 justify-start gap-3 rounded-xl border border-edge-subtle px-3 py-2.5 text-left hover:border-edge-default hover:bg-surface-inset",
  hint: "mt-4 text-xs text-text-4",
} as const;
