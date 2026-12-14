# Chat presentation and interaction

Public imports use `@/design-system`. These components do not import feature stores,
business permissions, API transport, provider SDKs or server data.

| Component | Responsibility |
| --- | --- |
| `ChatWorkspace` | Sidebar, toolbar and transcript layout; embedded/full-window sizing |
| `FullscreenDialog` | Inset, rounded workspace overlay, dimmed backdrop, focus containment, Escape and focus return |
| `AssistantPanel` | Resizable desktop dock and narrow-screen Sheet |
| `ChatTranscript` | Scroll ownership, following new turns, jump to latest |
| `ChatMessage` | Message alignment, timestamp and response action slot |
| `ChatComposer` | Controlled draft, composition-aware Enter, toolbar/info slots and character limit |
| `ChatSendButton` | Actual send/Stop state and accessible button labels |
| `ChatWelcome` | Permission-filtered suggestions supplied by the feature |
| `ConversationList` | Search, selection and shared accessible row action menus |

`Chat.tsx` remains a compatibility export barrel. Token-based Tailwind variants
live in `chat.variants.ts`; existing shared geometry and message styles remain in
the established chat stylesheet. No new React inline style objects or JavaScript
height writes are used for the composer. Its input grows through CSS field sizing,
with a normal multiline textarea fallback.

## Feature integration

`AIAssistantView` composes an inset overlay above the dashboard. The history rail
has its own header and collapse control; restoring it is available on the canvas.
The canvas has a minimize control rather than a dashboard-style toolbar. An empty
conversation places the welcome, composer and suggestion shortcuts in that order.
`AIWorkspaceToolbar` owns navigation
callbacks; `AIConversationHistory` owns server history and mutation state;
`AIWelcome` supplies suggestions filtered through current permissions/features;
`AskAIInput` adapts the draft store to the composer. Suggestions fill and focus an
editable draft; they do not send requests automatically.

Drafts and the active conversation remain in the existing scoped feature store
across dock/expand transitions. Closing expanded mode removes its focus scope
before handing control to the panel. Read-only is an explicit feature-supplied
label, not a design-system guarantee of authorization.

## Reviewed component references

- [Astryx component library](https://astryx.atmeta.com/components): chat composer,
  layout, message, metadata and tool-call component families.
- [21st.dev Agent Elements InputBar](https://agent-elements.21st.dev/docs/input-bar):
  controlled composer with independent toolbar and information slots.
- [Agent Elements](https://agent-elements.21st.dev/docs): separated transcript,
  tool renderer and agent interaction components.
- Cloudflare Ask AI: inspected authenticated docked and expanded conversation
  experiences as a product interaction reference.

This change uses Vritti's existing primitives and Radix interaction layer. It does
not install either external runtime or vendor their component source. References
inform composition contracts; they are not claims that upstream packages are
already integrated. Future source adoption must record its license and provenance,
and adapters must preserve these boundaries and Vritti's theme tokens.

## Verification

Run `npm run check` and `npm run build`. Browser checks should cover full-window
coverage, mobile layout, sidebar/history controls, focus, Escape, draft continuity,
composition input, cancellation, loading/error states and current appearance.
`/design-system` provides the existing composer interaction reference without
calling business services. No fake workforce responses belong in application UI.
