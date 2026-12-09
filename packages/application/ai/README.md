<!--
Stackra file contract:
Purpose: the README of @stackra/ai: the AI kinds, the tool-table vocabulary, decide and retrieve, approvals, routing, guardrails and their drivers, the token meter, the agent runtime, the page reader and the events.
Boundary: documentation only; the rules for agents are in AGENTS.md.
Runtime: none (Markdown)
Governing contract: ADR 0100, ADR 0155, ADR 0156, ADR 0216, ADR 0294, ADR 0360, ADR 0399; ADR 0450; STA-1377.
-->

# @stackra/ai

The AI kinds of a module's `ai/` group and the vocabulary of the MCP tool table gen writes, plus `decide()`, one
typed answer from a model on AI SDK core. All of it is free code (ADR 0155). Tools are never written here: a query is
a tool by default, and so is an action whose actors include a user unless it says `tool: false` with a reason (ADR
0360 decision 4); gen derives the tool table, and the one MCP gateway in the `ai` service serves it. An app's client
tools, which change only the viewer's screen, come from its own declarations the same way (ADR 0490).

**Tier:** `tier:lib` (`packages/application/ai`). One entry, `.`. Depends on `@stackra/actions` (types, and `UsageRecorded` for the meter),
`@stackra/container`, `@stackra/contracts`, `@stackra/search` (ports), AI SDK core (`ai`) and zod.

## What is here

| Symbol                                                                           | Use                                                                                                         |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Prompt`, `Prompt({ version })`                                                  | kind base of a versioned MCP prompt in `ai/<name>.prompt.ts`                                                |
| `Skill({ tools })`                                                               | kind base of an agent skill in `ai/<name>.skill.ts`; `examples` field typed `SkillExample`                  |
| `Facts<M>`                                                                       | kind base of the facts about one record in `ai/<name>.facts.ts`; `provide(id, ctx)`                         |
| `FactsContext`, `ContextFacts`                                                   | types: `provide`'s context (`actor`, `locale`, `authorize`, `money`) and result                             |
| `ToolSource`                                                                     | `Query`, `Action`: what a tool row of `#stackra/ai` projects                                                |
| `Approval`, `approvalFor(risk)`                                                  | `Confirm` (L2), `NamedApprover` (L3, L4): the default human gate of an agent's call                         |
| `retrieve(query, { index, embedder, topK, scope })`                              | top-k passages (`text`, `source`, `score`) for a `Facts` class, over the `VectorIndex` and `Embedder` ports |
| `decide({ model, prompt, ... })`                                                 | one of `choices`, a `score` in a range, or `yesNo` as a boolean, typed                                      |
| `PromptClass`, `SkillClass`, ...                                                 | types: the class types and options of the kinds above                                                       |
| `resolveApproval(request, { floor, policy, preferences })`                       | the approval-mode resolver of ADR 0360 in its fixed order; `ApprovalMode` names the deciding mode           |
| `routeModel(request, table)`, `resolveModel(choice, drivers)`                    | the model router by task, region and data class, and the bound provider driver's model instance             |
| `allowFields(facts, dataClass, allowList)`, `redact(text, rules)`                | the field allow-list per data class and the redaction rules, before context reaches a model                 |
| `checkBudget(used, requested, budget)`                                           | the meter check: refuse a run over its token budget, warn at the budget's share                             |
| `GuardrailBlockedError`                                                          | the 403 refusal (`guardrail_blocked`) `AgentRuntime` raises when a layer blocks a prompt or an answer       |
| `runGuardrails(layers, text, stage)`                                             | the layered guardrail check: redactions pass on, flags collect, the first block wins                        |
| `PatternGuardrailDriver`, `PiiGuardrailDriver`                                   | guardrail layers over configured patterns, and over contact rules plus the Market's national ID formats     |
| `InjectionGuardrailDriver`, `ClassifierGuardrailDriver`                          | the prompt-injection heuristic (weighted signals, hidden characters) and a routed model picking a label     |
| `GuardrailLayer`, `GuardrailEffect`, `GuardrailStages`                           | the port the drivers extend; `block`, `redact` or `flag` per stage (`input`, `output`), as settings data    |
| `AiMeter`, `AI_METERS`, `AiUsage`                                                | `usage.recorded` on `ai.tokens` per direction, with the model and scope, for entitlement limits             |
| `runEvals(cases, subject)`                                                       | an eval suite run, for CI on AI SDK's mock or recorded models                                               |
| `routeIntent(text, intents, { model })`                                          | the intent router: a phrase match, else one `decide` among the keys                                         |
| `PageReader` (`./contracts`), `MemoryPageReaderDriver`, `HttpPageReaderDriver`   | read one URL into text and product hints (ADR 0450)                                                         |
| `checkEgress(url, policy)`, `parsePage(html, baseUrl, maxChars)`                 | the page reader's egress check and its HTML extraction, shared by both drivers                              |
| `RemoteToolSource` (`./contracts`), `MemoryRemoteToolSourceDriver`, `StreamableHttpRemoteToolSourceDriver` | the granted tools of outside MCP servers, listed and called (see Remote tools)                    |
| `remoteToolAllowed(server, name)`, `RemoteToolPolicy`, `RemoteToolCredentials`   | the per-scope allow-list both drivers enforce, the HTTP driver's bound and its credentials resolver         |
| `A2aDirection` (`./contracts`)                                                   | `inbound` or `outbound`: the direction of an `A2aTask` row                                                  |
| `offerClientTools`, `ClientToolKind`, `SurfaceKind` (`./contracts`)              | the client tools a screen is offered; none for an MCP host, WhatsApp or a background run (ADR 0490 d3)      |
| `resolvePageContext`, `PageContext`, `ClientResultInput`, `CLIENT_RESULT_ACTION` | the page context the SDK sends and its server resolution; the client result action's input and contract     |
| `ApprovalRequested`, `ApprovalResolved`, `RunCompleted`                          | the three integration events of ADR 0100 decision 11 (`ai.approval.requested.v1` and the others)            |

## Erasure

`ConversationStore.forget(principalId)` erases a principal's conversations and their messages (both drivers), for a
subject's erasure (ADR 0189 decision 2). The Postgres store removes each erased conversation's runs with their steps,
tool calls and approvals first, in the same unit of work: a run references its conversation with no cascade (ai.0001),
so a conversation with a run could not be deleted on its own. `RunStore.forget(principalId)` erases the runs that acted
for the principal elsewhere: as the actor, or the person in `onBehalfOf` up to two delegations deep. Both run under the
caller's scope, so row-level security limits them to what the caller sees; a row a legal hold covers stays (`purge`
skips it), and so does what it references. This package cannot import @stackra/privacy (privacy depends on it through
workflow and rules), so the host's erasure listener calls both (an AI service's listener on `erasure.requested`).

## Retrieval for Facts

`retrieve` is the vector/RAG helper (owner decision 23), not a tool source: it embeds the query with the `Embedder`, asks
the `VectorIndex` (both from `@stackra/search/contracts`) for the top-k hits in the caller's scope, and returns
`RetrievedPassage`s. A `Facts` subclass injects the two ports and returns the passages from `provide`.

**One vector store (ADR 0465).** Every embedding lives in `search.vector_items` behind `VectorIndex`; this package
keeps no vector table. Migration `ai.0002_drop_embeddings` drops `ai.embeddings` and the `Embedding` model is gone
(nothing ever wrote it). Migration `ai.0003_append_only_ai_tables` revokes `UPDATE` on `ai.messages`, `ai.steps`
and `ai.tool_calls`, the tables of the `AppendOnly` models (`t.appendOnly()`, STA-1413). Conversation memory, when it lands, upserts through `VectorIndex` with
`{ conversationId, messageId, embedder, contentHash }` as item metadata and the caller's scope; the message text stays
sealed in `ai.messages`, so a memory item's `text` is the passage the model may see back, nothing more.

```ts
export class ArticleFacts extends Facts<Article> {
  constructor(index: VectorIndex, embedder: Embedder) {
    super();
    this.index = index;
    this.embedder = embedder;
  }

  async provide(articleId: Article["id"], ctx: FactsContext): Promise<ContextFacts> {
    const passages = await retrieve(question, {
      index: this.index,
      embedder: this.embedder,
      topK: 4,
      scope,
    });
    return { summary: `${passages.length} passages match.`, facts: { passages } };
  }
}
```

The scope is the caller's own, never request input; `source` is the passage's `source` metadata, else its id.

## A module's `ai/` group

```ts
// ai/explain-order.prompt.ts: template orders::ai/explain-order.md, evaluations orders::ai/explain-order.eval.json,
// arguments ExplainOrderInput in schemas/; all bound by name
export class ExplainOrderPrompt extends Prompt {}

// ai/orders-support.skill.ts: instructions orders::ai/orders-support.md
export class OrdersSupportSkill extends Skill({
  tools: [GetOrderQuery, ListOrdersQuery, CancelOrderAction],
}) {
  readonly examples = [
    {
      input: "cancel my last order",
      calls: [
        { tool: ListOrdersQuery, input: { limit: 1 } },
        { tool: CancelOrderAction, input: { orderId: "$0.items[0].id" } },
      ],
    },
  ];
}

// ai/order.facts.ts: attached when a conversation names an `ord_` id
export class OrderFacts extends Facts<Order> {
  constructor(orders: OrderService) {
    super();
    this.orders = orders;
  }

  async provide(orderId: Order["id"], ctx: FactsContext): Promise<ContextFacts> {
    const order = await this.orders.findOneOrFail({ id: orderId });
    await ctx.authorize(order);
    const view = this.orders.toView(order);
    return { summary: `Order ${view.id} is ${view.status}.`, facts: { ...view } };
  }
}
```

`Skill({ tools })` throws a `TypeError` for a class that is not an exposed tool (a query or an action with `tool: false`) and for a tool listed twice. A tool's risk is its permission's; gen checks it.

## Approvals

| Permission risk | `approvalFor`   | Meaning                                                                     |
| --------------- | --------------- | --------------------------------------------------------------------------- |
| L0, L1          | `undefined`     | runs at once, under the caller's own permissions                            |
| L2              | `Confirm`       | the person the agent acts for confirms; settings may turn it off per action |
| L3, L4          | `NamedApprover` | a named human approves each call; never turned off                          |

## Approval modes

`resolveApproval` decides one agent tool call in the fixed order of ADR 0360: IAM, entitlement and flag, the live
environment (a structural change on live is refused: it goes through a sandbox), the floor, the organisation's policy,
the user's preferences, then the default by level.

```ts
import { resolveApproval } from "@stackra/ai";

const decision = resolveApproval(
  { action: "orders.order.refund@1", risk: "L2", tags: ["financial"], permitted, entitled },
  { floor, policy, preferences },
);
// { outcome: "named_approver", step: "floor" }
```

- The floor is data: `settings:platform-floor:*` and the market pack give its tags, tag sets (`external-communication`
  with `bulk`), recipient limit and the agent-delete rule. The resolver holds only the check.
- A floor hit or L3 and L4 always need a named human; the organisation may escalate it to another human, nothing
  relaxes it. Below the floor the organisation tightens first (`escalate`, `ask`), L0 and L1 run at once, then allow
  by default, always allow, and a bypass session where the organisation allows bypass.
- The session's switch reaches the gate on every tool call: pass `bypass: true` in the `PromptCall` (or the
  `ResumeDecision` of a resume) and `AgentRuntime` sets `ToolCallContext.bypass`. A queued run has no session, so its
  calls carry none.

## Model routing

`routeModel` picks the first row for the task, the tenant's own rows (its keys) before the product's, that the data
class allows and that serves the tenant's region; otherwise a fallback jurisdiction of the region's rule, disclosed,
skipping those that need an opt-in the tenant did not give. A strict tenant, or a data class marked in-region only,
never falls back; a class whose enabled providers list is empty is closed. The table, the regions and the classes are
data. `resolveModel` hands the choice to the bound `ModelProviderDriver`, which resolves its own credentials.

The bound drivers are collected behind the `ModelProviders` port (`ai.ModelProviders`): the ai service binds a driver
that lists them, and its `AgentModels` driver calls `resolveModel(choice, container.get(ModelProviders).drivers())`.
Only the token is here; the Bedrock and Anthropic drivers are the ai service's.

### Models through a hosting platform (`app_services`, STA-3635)

An app hosted on a platform (a member app on Workers for Platforms) has no model key of its own. Bind
`AppServicesModelProvidersDriver` (driver `app_services`): it lists one provider, `app_services`, whose models post
each call to `<appServicesUrl>/api/app-services/ai/generate` through `outboundFetch` (so it runs on workerd; one attempt,
within `AiConfig.appServicesTimeoutMs`, 60 seconds by default because a model may think before its first token) and read the
streamed answer back as an AI SDK v4 model. A route row names it as `{ provider: "app_services", model: "fast" }`: the
model id is the platform's tier (`fast` or `smart`), and the platform picks the model for it (the platform's current
Claude models, for example), holds the key and meters the call in the owner's credits (reported as
`providerMetadata.app_services.credits`).

| `AiConfig` field       | Default | Meaning                                                                    |
| ---------------------- | ------- | -------------------------------------------------------------------------- |
| `appServicesUrl`       | `""`    | the platform's base address (`https://`, or `http://` for a local preview) |
| `appServicesTimeoutMs` | `60000` | how long to wait for the answer to start (1 second to 5 minutes)           |

The route carries text turns only: tools, tool results and file parts are refused with
`UnsupportedFunctionalityError` before any call, and sampling settings are `unsupported` warnings. Failures are
`APICallError` with the route's status and error code, never the prompt; 402 (the owner's cap) is not retried. An empty
`appServicesUrl` is `LoadSettingError`. The route row's region is not sent: the platform serves the call from its own
region, so keep a data class that must stay in one region off this provider in the route table.

Context reaches the model through `allowFields` (a field allow-list per data class, deny by default) and `redact`
(contact details, document numbers and card numbers, with patterns from the market pack and the platform floor).

## decide

```ts
import { decide } from "@stackra/ai";

const route = await decide({
  model,
  prompt: `Route: ${text}`,
  choices: ["billing", "orders", "other"],
});
//    ^? "billing" | "orders" | "other"
const urgency = await decide({ model, prompt: `How urgent? ${text}`, score: { min: 1, max: 5 } });
const isComplaint = await decide({ model, prompt: `Is this a complaint? ${text}`, yesNo: true });
```

`model` is a provider model instance the service built (Bedrock through its cloud role, or a provider whose key is a
secret name resolved at run time). A model id string is refused: AI SDK would resolve it through its hosted gateway,
an LLM proxy ADR 0155 rules out. An answer outside the choices or the range rejects with AI SDK's
`NoObjectGeneratedError`.

## Guardrails

`runGuardrails(layers, text, stage)` runs each layer on the text the layer before it let through. A layer answers
pass, pass with the text redacted, pass with flags, or block. The result is the text the model may see and every flag
with its layer, or the first block. Each driver takes its effect per stage (`GuardrailEffect`: `block`, `redact` or
`flag`) and all its patterns as settings or market-pack data; none is written in code. Every driver extends
`Driver(GuardrailLayer)`; a service's own layer may extend it too, or be any object of the `Guardrail` shape.
Each driver's options (`PatternGuardrailOptions`, `PiiGuardrailOptions`, `InjectionGuardrailOptions`,
`ClassifierGuardrailOptions`) are runtime class tokens: pass an object literal when you construct a layer, or bind
the token with `useValue` when the container builds it.

`AgentRuntime` runs every bound `GuardrailLayer` (`DiscoveryService.getAll`, wiring order) on the prompt before it is
stored and on the final answer before it is stored: a redaction is what the conversation keeps and the reply carries,
and a block throws `GuardrailBlockedError` (a blocked prompt opens no run; a blocked answer fails the run with
`guardrail_blocked`). A stream's `textStream` and `uiStream` have already shown the unredacted answer; only its `reply` is checked.

```ts
const layers = [
  new InjectionGuardrailDriver({
    ...settings.ai.injection,
    stages: { input: GuardrailEffect.Block },
  }),
  new PiiGuardrailDriver({
    rules: floor.redaction, // emails, phones, cards
    nationalIds: NationalIdFormats$.parse(valueOf(pack, "identity.national_ids", today)?.value),
    stages: { input: GuardrailEffect.Redact, output: GuardrailEffect.Redact },
  }),
  new PatternGuardrailDriver({
    rules: settings.ai.denylist,
    stages: { output: GuardrailEffect.Block },
  }),
  new ClassifierGuardrailDriver(providers, {
    ...settings.ai.policy,
    route,
    stages: { output: GuardrailEffect.Flag },
  }),
];
const checked = await runGuardrails(layers, reading.text, "input");
if (!checked.pass) return refuse(checked.guardrail, checked.reason);
send(checked.text);
```

| Driver                      | Catches                                                                                       | Effects             |
| --------------------------- | --------------------------------------------------------------------------------------------- | ------------------- |
| `PatternGuardrailDriver`    | any configured `RedactionRule` (denylists, banned phrases, Arabic word lists)                 | block, redact, flag |
| `PiiGuardrailDriver`        | contact rules, and numbers that pass one of the Market's `IdentifierFormat`s and check digits | block, redact, flag |
| `InjectionGuardrailDriver`  | weighted `InjectionSignal`s plus hidden characters, from a threshold                          | block, redact, flag |
| `ClassifierGuardrailDriver` | a model, routed through `ModelProviders`, choosing a label outside the allowed ones           | block, flag         |

Reasons and flags are rule names, document kinds and labels, never the caught text. Put the PII layer before the
classifier when the classifier's model is a third party's. The injection heuristic lowers risk; the tool approval floor
stays the control.

## Token meter

`AiMeter.tokens(usage, { reference, model, scopeId, actor })` writes one `usage.recorded` (`@stackra/actions`) per
direction through the outbox: meter `ai.tokens`, kind `sum`, key `ai.tokens.input` or `ai.tokens.output`, the model as
`subject`, the run or call id as `callId`. An entitlement limit on `ai.tokens` caps a scope's AI spend; prices per
model are rate-card data. `AgentRuntime` calls it with each settled loop's summed usage (the run id as reference, the
routed model as `<provider>/<model>`, the run's scope and actor); a service that calls a model outside the runtime
calls it with AI SDK's `usage` itself.

## Page reader

`PageReader` (`ai.PageReader`, ADR 0450) reads one web page: `read(url)` returns the `PageReading` (final URL, status,
title, language, readable text cut at the policy's limit, and `ProductHint`s from schema.org `Product` JSON-LD) or a
`PageReadRefusal` code. It does not crawl, run scripts, send cookies or store anything.

```ts
const pages = HttpPageReaderDriver.within(settings.pageReader, egressFetch);
const result = await pages.read("https://shop.example.com/products/abaya");
if (result.ok) draft(result.page.products); // [{ name: "Black Abaya", price: "129.00", currency: "SAR", ... }]
```

- Every URL and redirect target passes `checkEgress`: https, the default port, no credentials, a public host name
  (no IP literal, `localhost`, single label or private suffix), then the policy's deny and allow lists.
- `PageReaderPolicy` (`maxBytes`, `timeoutMs`, `maxRedirects`, `maxTextChars`, `userAgent`, `allowHosts`, `denyHosts`)
  comes from settings; nothing here sets a default. The check reads the URL only, so the service passes a fetch that
  goes through its egress proxy, which cannot reach private addresses. With none passed, the reader fetches through
  `outboundFetch` within `timeoutMs` (one attempt), which the same limit also applies to the body read (ADR 0260
  amendment 2026-12-09).
- A reading is untrusted: hand it to a model as data, under the guardrails.
- `MemoryPageReaderDriver.of({ [url]: html })` serves tests and evals through the same `parsePage`.

## Remote tools (MCP client)

`RemoteToolSource` (`ai.RemoteToolSource`) lets an agent run use the tools of an outside MCP server, through the one AI
runtime (ADR 0492; one client for every agent product, STA-3540). `tools(server)` lists the server's tools that the grant
allows, and `call(server, name, input)` calls one; both answer a `RemoteToolRefusal` code instead of throwing.

```ts
const remote = StreamableHttpRemoteToolSourceDriver.within(settings.remoteTools, {
  // The server key is the Connection's id; the secret is read in this process, never in a sandbox.
  credentials: async (server) => (await connections.byId(LinearMcpConnection, server.key)).credentials(),
  fetcher: egressFetch,
});
const server = { key: connection.id, url: connection.url, allowTools: connection.allowTools };
const listed = await remote.tools(server); // only the granted tools, `server` set on each
const answer = await remote.call(server, "create_issue", { title: "Broken link" });
```

- The server row is data: the scope's MCP server Connection (`McpServerConnector`, `ConnectorKind.McpServer` of
  `@stackra/integrations`) holds the URL and `allowTools` (exact names, `prefix*`, or `*`; empty grants nothing).
  `remoteToolAllowed` is checked first in both drivers: an ungranted tool is never listed, and a call to it is refused
  (`not_allowed`) before anything is sent.
- Credentials are added outside any sandbox: the HTTP driver asks its `RemoteToolCredentials` resolver for headers per
  request and keeps none. A credential naming a protocol header (`content-type`, `accept`, `mcp-*`) is dropped.
- The HTTP driver speaks MCP's streamable-HTTP transport: `initialize` and `notifications/initialized` once per server
  (a 404 on the session opens it once more), `tools/list` page by page up to `maxPages`, `tools/call`, with answers read
  as JSON or as an event stream. Every URL passes `checkEgress`; redirects are refused, never followed.
- `RemoteToolPolicy` (`maxBytes`, `timeoutMs`, `maxPages`, `protocolVersion`, `clientName`, `clientVersion`,
  `allowHosts`, `denyHosts`) comes from settings; nothing here sets a default. With no fetch passed the driver uses
  `outboundFetch` within `timeoutMs`, one attempt per request.
- Descriptions and answers are untrusted: hand them to a model as data, under the guardrails. `readOnly` is the
  server's hint, never a grant; the run's approval mode decides.
- `MemoryRemoteToolSourceDriver.of({ [serverKey]: tools })` serves tests and evals under the same allow-list.

## Client tools and page context

A client tool changes only the viewer's screen: it is L0, needs no approval, and never calls a server action (ADR 0490
decisions 1 and 2). gen writes an app's `ClientToolTable` as `#stackra/client-tools`; `offerClientTools(table, surface,
held)` filters it for a session and gives a surface that is not a screen, or whose table hash differs, nothing.

```ts
await runtime.prompt(agent, text, {
  actor,
  surface, // SurfaceDescriptor: id, kind, app, hash, route, locale
  clientTools: offerClientTools(table, surface, heldPermissions),
  onClientTool: (part) => relay.send(surface.id, part), // the `client_tool` stream part, to this surface only
});
```

A client tool call parks the run as `waiting_client_tool` (`RunRecord.clientPending`), emits a `ClientToolPart` and arms a
30 second timer (`CLIENT_TOOL_TIMEOUT_MS`). The surface runs the generated handler and answers through the ai service's
`ai.run.client_result` action (`CLIENT_RESULT_ACTION`, `PUT /app/runs/:runId/client-result`, input `ClientResultInput`), which
calls `runtime.resolveClientTool(runId, answer)`. A result is checked against `ClientToolResult` (`done`, an optional code)
and a bad one reaches the model as `client_result_invalid`. No answer in time: `expireClientTool` resumes with
`client_unavailable`. An unknown or already answered tool call id is refused with `ClientToolNotPendingError`.

`resolvePageContext(context, { provide, allowList, budgetTokens })` turns the `PageContext` a turn carries (public ids and
declared keys only) into what the model sees: each id the caller can read loaded through its `Facts` class and cut to the
data class's allow-list, any other id dropped, the records held to the token budget (ADR 0490 decision 6).

## The assistant kit (`./react`)

`AssistantProvider` fills `@stackra/ui`'s `AssistantContext` for a screen (the client, the workspace's settings, the
screen and page, the actions modules add) and draws the Ask AI panel once, so every assistant part below it works: the
ask box, the launcher and its button, the ghost text, the action menu, the draft review, the field assist, the
collection tools, the status line and the made-with marker. Without it, no assistant part draws. `resolveAssistantEnabled`
reads the workspace, screen and field switches; `createMockAssistantClient()` answers every task offline and the same
way each time, for demos and tests.

The parts are neutral: they say "Ask AI", draw a neutral mark and use the `--assistant-*` colours. A product gives its
assistant its own name, mark and words with `mark` and `text` on `AssistantProvider`, or once at the app root with
`@stackra/ui`'s `AssistantIdentityProvider` (what a provider leaves out comes from the one above it):

```tsx
<AssistantProvider client={client} screen="orders" screenLabel="Orders" mark={<ProductTile />} text={productWords}>
  <OrdersScreen />
</AssistantProvider>
```

A chat turn's typed data parts travel as `data-assistant-<kind>` (`AssistantPartKind`: table, chart, KPI, form,
question, report, artifact, widget reference, suggestions, answer); `ChatSurface` draws each with its default renderer.

## Events

ADR 0100 decision 11 allows three integration events and no others. `PostgresRunStoreDriver` (`./node`) records each on
the row that changes, so the outbox writes it in the same flush: `ApprovalRequested` on the run as it parks on a gated
tool call, `ApprovalResolved` on the approval as it is granted or denied, and `RunCompleted` on the run as it completes
or fails (with its steps and a failure's code). None carries prompt, response or tool input text. The memory store
records none: it has no outbox.

## Not here

The MCP gateway, conversations, runs, approvals storage (the `ai_*` tables of ADR 0100 decision 10) and the provider
routing table's rows are the `ai` service's (ADR 0155 decision 4, ADR 0156); the router, the resolver and the checks
they run are here. Intents are the `intent` option of an action or query; plans run as workflows
(`@stackra/workflow`); the `entitlement_required` refusal is `@stackra/entitlements`'. The local developer MCP is
`@stackra/mcp`.
