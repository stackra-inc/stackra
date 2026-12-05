---
"@stackra/ai": minor
---

The assistant kit's React hooks, the new `@stackra/ai/hooks` entry (ADR 0538 decisions 14 to 16): React with no DOM, so
web and React Native share them. `AssistantProvider` shares the client, the public configuration, the dictation port and
the page context; `useAssistant` runs AI SDK `useChat` over the kit client for the messages and adds the client's state,
decisions, decide and reply; `usePageContext`, `useDecisions`, `useAttachments` (held to the configuration's limits) and
`useVoiceInput` (a stub that hides a cloud port when dictation must stay on the device) complete it. `DictationPort`
joins `@stackra/ai/contracts`. `ai` and `@ai-sdk/react` are pinned by range within their majors (STA-2962).
