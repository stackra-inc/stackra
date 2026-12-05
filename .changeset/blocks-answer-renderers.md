---
"@stackra/blocks": minor
---

The assistant's kit renderers on the web (ADR 0538 decisions 21 to 24): `AnswerBlocks` draws a `data-blocks` part
through `@stackra/experience`'s `DocumentRenderer` with a web component for each of the 19 catalogue v1 blocks
(`registerAnswerBlocks`, `ANSWER_BLOCK_COMPONENTS`) and shows "part of this answer couldn't be shown" for a node it
refuses; `DecisionCard` answers a decision (approve, change with a note, reject) on `ApprovalCard`;
`ConversationsPane` lists past conversations. The thread now draws tool calls, answer blocks, questions back
(`AssistantAsk`), the scope line and the waiting decisions (`AssistantDecisions`), and `AssistantWidget` takes the
host's verbs (`AssistantHost`) for the blocks' controls.
