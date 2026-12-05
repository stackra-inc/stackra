# @stackra/blocks

Stackra cross-module blocks: blocks that draw on more than one module, so they cannot live in one module's `./react`
kit (ADR 0538 decision 32, amending ADR 0504 decision 1). The first is the assistant: the web widget over the
`@stackra/ai` hooks, and the answer catalogue v1 the assistant server checks answers against.

**Tier:** `tier:lib` (`packages/experience/blocks`). Entries `./answer` (no React, no DOM) and `./assistant` (web).
Depends on `@stackra/ai` (contracts, client and hooks), `@stackra/experience` (the `Block` kind and
`validateDocument`), `@stackra/ui`, `@stackra/i18n`, `@stackra/validation`, `@stackra/container` and
`@stackra/contracts`. React, React Aria and AI SDK `@ai-sdk/react` are optional peers, needed by `./assistant` only.
Nothing depends on `@stackra/blocks`: `@stackra/ai` never imports it, and the design system never imports a kit
(ADR 0504 decision 3).

## What is here

| Entry         | Symbol                                                                         | Use                                                                    |
| ------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `./answer`    | `AnswerKpiBlock` … `AnswerNoSourceBlock`, `ANSWER_BLOCK_CLASSES`               | catalogue v1: 19 `Block` classes of kind `answer`, category `assistant` |
| `./answer`    | `answerBlocks(allowed?)`                                                       | the allow-list map the server passes to `validateDocument`             |
| `./answer`    | `ExperienceAnswerValidatorDriver`                                              | the `AnswerValidator` binding the app's composition root binds         |
| `./assistant` | `AssistantWidget`                                                              | the whole web assistant: provider, launcher and side panel             |
| `./assistant` | `AssistantLauncher`, `AssistantPanel`                                          | the button that opens it and the side panel                            |
| `./assistant` | `AssistantThread`, `AssistantComposer`, `AssistantStatus`                      | the conversation, the composer and the state line, for your own layout |
| `./assistant` | `AssistantDecisions`, `DecisionCard`                                           | the decisions waiting for the person: approve, change or reject        |
| `./assistant` | `AnswerBlocks`, `registerAnswerBlocks`, `ANSWER_BLOCK_COMPONENTS`              | an answer's catalogue v1 blocks, drawn through `DocumentRenderer`      |
| `./assistant` | `AssistantAsk`, `ConversationsPane`                                            | a question back to the person; the past conversations                  |
| `./assistant` | `AssistantHost`, `AssistantHostContext`                                        | what the page does for the blocks (open a record, run an action, …)    |
| `./assistant` | `useAssistantIdentity`                                                         | the product's name, greeting, disclosure and starters in the locale    |
| `./native/assistant` | `AssistantWidget`, `AssistantSheet`, `AssistantLauncher`                 | the phone assistant: provider, floating launcher and detented form sheet |
| `./native/assistant` | `AssistantThread`, `AssistantComposer`, `AssistantStatus`, `AssistantDecisions` | the same parts on React Native, on the same hooks and state     |
| `./native/assistant` | `AnswerBlocks`, `DecisionCard`, `AssistantAsk`                           | catalogue v1 through the native `DocumentRenderer`; decisions; asks    |

## Putting the assistant on a page

```tsx
import { createAssistantClient, createSocketTransport } from "@stackra/ai/client";
import { AssistantWidget } from "@stackra/blocks/assistant";

const client = createAssistantClient({ transport: createSocketTransport({ url, ticket }) });
client.open(null);

<AssistantWidget client={client} config={publicConfig} pageContext={pageContext} />;
```

`AnswerBlocks` needs the app's container to bind the web document `Renderer` (the generated wiring does). Pass
`host={{ openRecord, navigate, runPageAction, runAction, openArtifact, openWidget, startGuide }}` to give the answer
blocks their controls; a verb the host leaves out draws no control.

The product's words (its assistant's name, greeting, starters and disclosure) come from its public configuration
(`AssistantPublicConfig`); the widget's own words come from `assets/lang/<locale>/blocks.json` in seven languages.

## Putting the assistant on a phone

```tsx
import { AssistantWidget } from "@stackra/blocks/native/assistant";

<AssistantWidget client={client} config={publicConfig} detents={[0.6, 0.92]} host={host} />;
```

The phone widget shares the web widget's client, hooks and rules: the same send rule, decisions, asks and history,
and the same navigation and link rules (app paths, and `https:` only on `host.allowedOrigins`). `detents` are shares
of the screen; the full height is always the last stop, and the configuration's `placement.native.detents` apply when
the prop is left out. The app's container binds the native document `Renderer`. `ToolCallCard`, `ScopeLine`,
`PlanView` and `NoSourceMarker` have no native part yet, so the phone draws them as short lines in the same `ui` words.

## Checking answers on the server

```ts
import { AnswerValidator } from "@stackra/ai/contracts";
import { ExperienceAnswerValidatorDriver } from "@stackra/blocks/answer";

// composition root: the assistant server checks every data-blocks part through this port (fail closed when unbound)
{ port: AnswerValidator, candidates: { experience: () => Promise.resolve(ExperienceAnswerValidatorDriver) } }
```

## Accessibility

The panel is a React Aria dialog: focus moves in when it opens and returns to the launcher when Escape closes it. A
streamed answer is not read word by word; a polite status says "<name> answered." once per answer. Every part carries
`data-slot` (and `data-state`, `data-status` or `data-kind` where it has one) for themes, tests and agents. Answers keep
their own direction, and the launcher and panel sit at the reading end in Arabic.

## Verification

`pnpm turbo run lint typecheck test --filter=@stackra/blocks`. The widget tests run in jsdom over the kit's mock
transport, under the real `@stackra/i18n` provider in English and Arabic, with axe-core over the open widget and every
answer block; no network and no model.
