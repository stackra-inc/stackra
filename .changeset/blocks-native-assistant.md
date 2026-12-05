---
"@stackra/blocks": minor
"@stackra/ui": minor
---

`@stackra/blocks/native/assistant` puts the assistant on a phone (STA-3327, ADR 0538 decision 32): `AssistantWidget`
with a floating launcher and a detented form sheet (`detents={[0.6, 0.92]}`, or the configuration's
`placement.native.detents`), `AssistantThread`, `AssistantComposer`, `AssistantStatus`, `AssistantDecisions` (the
native `ApprovalCard`), `AssistantAsk` and `AnswerBlocks`, catalogue v1 drawn through the native `DocumentRenderer`.
It runs on the same `@stackra/ai` client and hooks as the web widget, and keeps the same navigation and link rules:
app paths, and `https:` only on `allowedOrigins`. The logic both widgets share (identity, decision rows, asks, tool
calls, actions, charts, tables, diffs, the state line) now lives in pure helpers, so web and phone cannot drift.

`@stackra/ui/native` gains `announce(words)`, which says a line through VoiceOver or TalkBack without moving focus.
