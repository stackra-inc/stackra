<!--
Stackra file contract:
Purpose: the agent rules of @stackra/ai: where code goes, entries, the package invariants (page reader included), PII.
Boundary: documentation only; the user-facing guide is README.md.
Runtime: none (Markdown)
Governing contract: ADR 0100, ADR 0155, ADR 0156, ADR 0216, ADR 0294, ADR 0360, ADR 0399; ADR 0450; STA-1377; ADR 0490 (client tools, page context); STA-1631; ADR 0538 (assistant kit).
-->

# AGENTS — @stackra/ai

The AI kinds of a module's `ai/` group (`Prompt`, `Skill`, `Facts<M>`), the tool-table vocabulary (`ToolSource`,
`Approval`, `approvalFor`) and `decide()` on AI SDK core. Member at `packages/application/ai` (`tier:lib`), in the
programming model v3.1 shape (ADR 0294, 0305). Entries `.` (plus `retrieve`, the Facts retrieval helper over the
`@stackra/search` ports, and the agent runtime), `./contracts` (the runtime's ports and run vocabulary) and `./node` (the
ADR 0100 tables, the Postgres stores; storage home: ADR 0399). The assistant kit (ADR 0538) adds `./client` (no React, no
DOM) and `./hooks` (React, no DOM); never add a dependency on `@stackra/experience` (it reaches back through
`@stackra/rules`: a package cycle); its wire contract,
`PageContextV1`, decisions, `AssistantConfig` and the catalogue's props schemas are zod constants in `./contracts`
(`src/contracts/{wire,page-context,config,answer}`).

## Where code goes

| You are writing… | It goes in…                                 |
| ---------------- | ------------------------------------------- |
| A kind base      | `src/core/bases/<name>.base.ts`             |
| An enum          | `src/core/enums/<name>.enum.ts`             |
| A function       | `src/core/functions/<name>.function.ts`     |
| A schema         | `src/core/schemas/<name>.schema.ts`         |
| A type           | `src/core/types/<name>.type.ts`             |
| A port or record | `src/contracts/{ports,enums,types}/`        |
| A core-type port | `src/core/ports/<name>.port.ts`             |
| A service/driver | `src/core/{services,drivers}/`              |
| Node-only code   | `src/node/{models,drivers,casts,database}/` |
| A test           | `__tests__/<name>.<kind>.test.ts` beside it |
| Kit wire/config  | `src/contracts/{wire,config,answer}/`       |
| Kit client/hooks | `src/{client,hooks}/` (no DOM in either)    |

## Entries and barrels

- `src/{core,contracts,node}/index.ts` are stand-in barrels; `./contracts` imports no other entry.
- `src/core/index.ts` is a stand-in barrel until gen writes the entry barrels (STA-339); add every new public file to
  it and to the export list in `src/core/__tests__/index.test.ts`.

## This package

- AI SDK core (`ai`) is the only model library (ADR 0155, owner decision R-67). No LLM proxy gateway, no
  separate-language agent runtime (ADR 0227). Never accept a model id string: it resolves through AI SDK's hosted
  gateway.
- Never write a tool: tools are actions and queries, derived by gen. `Skill` checks only that each listed class is an
  exposed tool; the risk comes from the permission and is gen's check.
- Import `@stackra/actions` for types only, except `UsageRecorded` in `AiMeter` (`MeterKind` is
  `@stackra/contracts`'); the runtime check
  reads the kind registry through `@stackra/container`.
- A provider key is a secret name resolved at run time; no key, value or `.env` read here (ADR 0100 decision 14).
- No `tenant` vocabulary (R-59); no `enum`, no `#private` fields, no parameter properties.
- Configuration, not code: a floor tag, a recipient limit, a provider, a region, a warning share or a redaction pattern
  is data the caller passes (platform floor, market pack, product and tenant settings). The resolver, the router and
  the checks hold only mechanism.
- Text lives only in conversations, sealed by `HasEncryptedFields({ scope: "tenantId" }, "content")` on `Message`
  (bound to the owning tenant, ADR 0476; `ScopeKeyCast` is retired, add no cast of your own); runs, steps and tool calls hold hashes, codes and
  counts (ADR 0100 decision 9). A tool call is always an action dispatch through `ToolDispatcher` (ADR 0100 d3).
- `ModelProviders` (`.` entry) is only the token that collects `ModelProviderDriver`s; the Bedrock and Anthropic
  drivers and the driver that lists them are the ai service's (OS ai). Add no provider driver here.
- The session's bypass switch travels `PromptCall.bypass` / `ResumeDecision.bypass` to `ToolCallContext.bypass`; it is a
  wish the approval gate checks, never a grant. A queued run has no session and carries none.
- `PageReader` (`./contracts`, ADR 0450) reads one page; its drivers are here. `HttpPageReaderDriver` checks every URL
  and redirect with `checkEgress` and takes its limits as a `PageReaderPolicy` from settings: add no default limit,
  host or user agent in code. A reading is untrusted data for a model, never instructions; store none of it here.
- Guardrail drivers (`src/core/drivers/*-guardrail.driver.ts`) extend `Driver(GuardrailLayer)`; `Guardrail` stays the
  structural type `runGuardrails` takes. Every pattern, signal, weight, threshold, label and effect comes from
  their options (settings, market packs); national ID formats are `@stackra/validation`'s `IdentifierFormat`s, checked
  with `checkIdentifier`. A reason or flag is a code, never the caught text. Compile patterns in the constructor.
  Each `*GuardrailOptions` is an abstract class of declared fields, so the constructor parameter is a class token
  gen accepts (`token_not_a_class` otherwise); keep it a class, add fields with `declare readonly`.
- `AiMeter` writes `usage.recorded` on `ai.tokens` only (direction in the key, model in `subject`); prices and caps
  are rate-card and entitlement data.
- One vector store (ADR 0465): embed and recall through `VectorIndex` and `Embedder` of `@stackra/search/contracts`.
  Never add a vector column or embeddings table here; `ai.embeddings` was dropped by migration 0002.
- `Message`, `RunStep` and `ToolCall` are `AppendOnly`: migration 0003 revokes `UPDATE` on `ai.messages`, `ai.steps`
  and `ai.tool_calls` (`t.appendOnly()`). Never update one of their rows; a new append-only table states
  `t.appendOnly()` in its own migration (gen refuses `append_only_not_revoked`).
- `AgentRuntime` takes `AiMeter` and `DiscoveryService` by constructor type: it meters every settled loop (before the
  output check, since the tokens were spent) and runs `getAll(GuardrailLayer)` on the prompt (before anything is
  stored) and on the final answer. Store only the guarded text.
- Client tools (ADR 0490): a `ClientToolRow` is L0 and `from: "client"`, written by gen, never by hand. `PromptCall.surface`,
  `.clientTools` and `.onClientTool` carry the turn's surface; `AgentRuntime` keeps its tools, emitter and timers in
  process (`sessions`, `timers`), parks on the first client call of a step, and never dispatches one. A surface answer
  only ever reaches the model as `{ done, note? }` or a refusal code, never as free text. `ai.run.client_result` is the
  OS ai service's action; this package owns only its contract (`CLIENT_RESULT_ACTION`) and `ClientResultInput`.
- `resolvePageContext` drops any id whose `Facts` lookup refuses or is missing; add no id the caller sent to the model
  without it. Migration 0004 (`pending_surface_id`, `pending_tool`, `pending_expires_at`) widens `ck_runs_status` and
  `ck_tool_calls_outcome`.
- Only add a symbol a consumer imports today (the template, a package, or the registry row).
- Assistant server (ADR 0538 decision 28): `./server` builds on `AgentRuntime` (no second loop) and imports no
  `database`, `model` or `ui`. A thread is a conversation (its id, its owner). Every `chunk` and `state` is stored in
  the `ThreadStore` before it is broadcast; no message text, ticket or secret is ever logged; a cookie connection must
  come from an allowed origin, any other signs in with the single-use ticket in its first `hello`. A client's public
  configuration comes only from `AssistantServer.publicConfig`, whose minor answer is the host's speech policy (the
  `SpeechPolicySource` binding `SpeechService` reads); never send `config.public` itself. Attachments enter through
  `AssistantServer.upload` (`acceptAttachment` for the verified person and scope); a `send` names only files the
  `FileStore` holds for its sender, and the model gets `store:` links, never a public URL.
- Thread stores (ADR 0538 decision 14): `./edge` keeps the envelope log in a Durable Object
  (`createDurableObjectThreadStore`, no Workers import); a Node host binds `MemoryThreadStoreDriver`, whose window lives
  in the process while the durable truth stays in the ADR 0100 tables (a resume past the window reloads `history`).
  Never add a table for chunk text: text lives only in conversations.
- Assistant kit (ADR 0538): `./client` and `./hooks` never import the DOM, `@stackra/ui` or the core entry; every
  sequenced message passes the transport's `SeqGate`; no transport queues a write while not open; no provider is
  named in client code. New kit names are neutral (`Assistant*`, `Ai*`), never `Tamo*`.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only. Imports leaving a folder use the `#core/*` alias.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## Tasks

`pnpm turbo run <task> --filter=@stackra/ai` — `build`, `typecheck`, `lint`, `test`, `test:coverage`, `format`,
`format:check`, `clean`.

## PII

| Data                     | Where                       | Handling                                                                             |
| ------------------------ | --------------------------- | ------------------------------------------------------------------------------------ |
| `decide` prompt          | sent to the caller's model  | Not stored or logged here; the caller redacts personal data for third-party models.  |
| `ContextFacts` (by type) | built by a module's `Facts` | Public ids and what the principal may read only; stored by the ai service, not here. |
| Guardrail text           | checked in memory           | Never stored or logged; a verdict holds reason codes only, a redaction the text out. |
| Conversations, messages  | `ConversationStore`         | Erased per principal by `forget(principalId)` (gap gov6); held messages stay.        |
