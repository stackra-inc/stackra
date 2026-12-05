---
"@stackra/ai": minor
---

Catalogue v1 of the assistant's answer blocks (ADR 0538 decisions 21 and 22). Each block's props are a hand-written zod
constant in `@stackra/ai/contracts` (`ANSWER_CATALOGUE`, with the shared `ANSWER_REF_SCHEMA`, `ANSWER_LABEL_SCHEMA` and
`ANSWER_HANDLE_SCHEMA`), so a host without gen validates them. The new `@stackra/ai/answer` entry joins each schema to a
`Block` of category `assistant` and kind `answer` (`AnswerKpiBlock` to `AnswerNoSourceBlock`), and `answerBlocks(allowed?)`
returns the allow-list map the server passes to `validateDocument`. `@stackra/ai` now depends on `@stackra/experience`.
The catalogue has nineteen blocks: plan section 8.2 without `answer.mcp_app`.
