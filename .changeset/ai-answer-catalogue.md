---
"@stackra/ai": minor
---

Catalogue v1 of the assistant's answer blocks (ADR 0538 decisions 21 and 22). Each block's props are a hand-written zod
constant in `@stackra/ai/contracts` (`ANSWER_CATALOGUE`, with the shared `ANSWER_REF_SCHEMA`, `ANSWER_LABEL_SCHEMA` and
`ANSWER_HANDLE_SCHEMA`), so a host without gen validates them. The catalogue has nineteen blocks: plan section 8.2
without `answer.mcp_app`. The `Block` classes of kind `answer` are not in this release: `@stackra/ai` cannot depend on
`@stackra/experience`, which reaches back to it through `@stackra/rules`.
