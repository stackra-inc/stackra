---
"@stackra/ai": minor
---

`PageContext` version 1 and the decision contract (ADR 0538 decisions 17, 23 and 24). `PageContext` gains optional
`v: 1` and `locale` (an additive change), and its zod schemas move to `@stackra/ai/contracts`, which exports
`PAGE_CONTEXT_V1_SCHEMA` and `PageContextV1` (both fields required) so clients never import the core entry; the
envelope's `hello` carries one. `DecisionRequest` (kinds `approval`, `ask`, `plan`, `budget` and `named_approval`, a
single-use token, `expiresAt`, an optional preview and `undoable`) travels in each run `state`, and `DecisionAnswer` is
the `decide` message's body.
