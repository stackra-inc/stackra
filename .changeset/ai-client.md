---
"@stackra/ai": minor
---

The headless assistant client, the new `@stackra/ai/client` entry (ADR 0538 decisions 12 to 15), with no React and no
DOM. `createAssistantClient` owns the widget state machine and the decisions; `toChatTransport` feeds AI SDK `useChat`,
which owns the messages. `createSocketTransport` (rewritten from Agentic's `connectSession`) resumes after the last
`seq` with no duplicate, heals a gap, pings every 15 seconds, backs off from half a second to 30, never retries after a
refusal close and never queues a write while offline. `createSseTransport` carries the same envelope as the fallback,
and `createFallbackTransport` switches to it when the socket cannot open. `createMockTransport` is an in-memory server
for tests and demos.
