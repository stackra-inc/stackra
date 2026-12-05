---
"@stackra/ui": minor
---

Data props on the AI parts (STA-3297, STA-3317). JSON-first props beside the `ReactNode` slots: `ChatMessage` takes
plain `text`, and a `Reasoning` step takes plain `text` beside `content` (additive: `content` still works), each drawn in its own direction, on web
and native. Data hooks for themes, tests and agents: `data-slot` on `MessageScroller`, `Reasoning`,
`PromptSuggestions`, `ConversationList`, `MessageActions` and `QuestionnaireCard`, with `data-loading`,
`data-streaming`, `data-status`, `data-disabled`, `data-step` and `data-live` where a part has a state.
`MessageScroller` gains `isLive` (default true): false turns the log's announcements off for a host that announces
once per answer itself.
