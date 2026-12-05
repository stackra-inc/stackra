---
"@stackra/ai": minor
---

The assistant hooks share one `useChat` store (ADR 0538 decision 15, amendment of 2026-12-05): `AssistantProvider`
holds one `Chat` over the kit client, so every `useAssistant` below it shows the same thread. Chunks that arrive with
no request open, such as the result streamed after a decision or a replay, are resumed into its messages, and a thread
reset clears them. `@ai-sdk/react` is now an optional peer of `@stackra/ai`, needed only by `./hooks`.
