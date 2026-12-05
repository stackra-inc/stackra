---
"@stackra/ai": patch
---

`AssistantProvider` rebuilds the conversation from the thread's `history` after a reload, a thread switch or
`replay_gone` (user and assistant turns apart), stops the shared `Chat` before clearing it, and subscribes the bridge only
while mounted. `useAssistant().send` refuses while the shared `Chat` still has a request running.
