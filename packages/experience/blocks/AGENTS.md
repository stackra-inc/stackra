# AGENTS — @stackra/blocks

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/blocks: where code goes, the entries, the dependency direction and the word rules.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0538 (decision 32 and its amendment of 2026-12-05); ADR 0504 (decisions 2 to 7).
-->

Cross-module blocks (ADR 0538 decision 32): the assistant widget and the answer catalogue. Member at
`packages/experience/blocks` (`tier:lib`). Entries `./answer`, `./assistant` and `./native/assistant` (the phone widget).

## Where code goes

| You are writing…                                   | It goes in…                                     |
| -------------------------------------------------- | ----------------------------------------------- |
| An answer block class (kind `answer`)              | `src/answer/blocks/<name>.block.ts`             |
| The `AnswerValidator` binding                      | `src/answer/drivers/`                           |
| Isomorphic keys, catalogues and pure functions     | `src/core/{constants,functions}/`               |
| A web block of the assistant                       | `src/react/assistant-<name>/` with its props    |
| A React hook                                       | `src/react/hooks/`                              |
| A phone block of the assistant (React Native)      | `src/native/<name>/`, on `@stackra/ui/native`   |
| Logic the web and phone blocks share               | `src/core/functions/` (pure, no React)          |
| The widget's own words                             | `assets/lang/<locale>/blocks.json`, all seven   |
| A showcase entry                                   | `showcase/<slug>.json` (ADR 0504 decision 5)    |
| A test                                             | `__tests__/<name>.test.ts(x)` beside it         |

## This package

- `./answer` imports no React and no DOM; `./assistant` may import `./answer` and `core`, never the reverse.
- `./native/assistant` never imports `@stackra/ui/react`, React DOM or React Aria; it may reuse the DOM-free host
  context and error boundary from `src/react`.
- Nothing depends on `@stackra/blocks`. `@stackra/ai` never imports it or `@stackra/experience` (ADR 0538 amendment:
  the package cycle through `@stackra/rules`); the design system never imports it (ADR 0504 decision 3).
- Block props are the zod constants of `@stackra/ai/contracts` (`ANSWER_CATALOGUE`), joined by `registerSchemas`;
  never redeclare a schema here.
- A fix to how a part looks or reads belongs in `@stackra/ui`, never in a block or a demo.
- Every word is a key in `BLOCKS_KEYS` and `blocks.json` in all seven locales; the product's own words come from its
  configuration (`AssistantPublicConfig`), never from a catalogue. Arabic follows the Arabic voice guide.
- Blocks read the assistant through the `@stackra/ai/hooks` hooks under `AssistantProvider`; they open no network
  connection themselves.
- Tests run on the kit's mock transport (ADR 0538 decision 39); no model call, no network.
- `src/*/index.ts` are stand-in barrels until gen writes them (STA-339).

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.

## PII

None stored. The conversation passes through `useChat` in memory only; nothing here logs or persists message text.
