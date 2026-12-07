# AGENTS — @stackra/contracts

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/contracts: where code goes and the rules of the leaf vocabulary.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0294; ADR 0127 2026-10-24 note; owner D10 2026-10-28 (stackra-223: one RetryPolicy, backoffDelay and Duration).
-->

The leaf vocabulary of Stackra. Member at `packages/foundation/contracts` (`tier:lib`), in the programming model v3
shape (ADR 0294, 0295). Entry `.` only.

## Where code goes

| You are writing…               | It goes in…                                 |
| ------------------------------ | ------------------------------------------- |
| A kind base (`Port`, `Enum`)   | `src/core/bases/<name>.base.ts`             |
| A platform enum                | `src/core/enums/<name>.enum.ts` (`Enum.of`) |
| A core port                    | `src/core/ports/<name>.port.ts`             |
| A shared type                  | `src/core/types/<name>.type.ts`             |
| A value namespace (`Duration`) | `src/core/constants/<name>.constant.ts`     |
| A function                     | `src/core/functions/<name>.function.ts`     |
| A test                         | `__tests__/<name>.<kind>.test.ts` beside it |

The whole package is one `.` entry, so its enums, ports and types sit under `src/core/`, not `src/contracts/`: a
`src/contracts/` folder would become a `./contracts` entry, and consumers import `@stackra/contracts`.

## Entries and barrels

- `src/core/index.ts` is a stand-in barrel (`Purpose: Stand-in barrel:`) until gen writes the entry barrels (STA-339);
  add every new public file to it and to the export list in `src/core/__tests__/index.test.ts`.
- `stackra.config.ts` imports `definePackage` from this package by name, like every other member.

## This package

- Zero workspace dependencies at runtime. A new import from another `@stackra/*` package here is a cycle: every
  foundation package depends on this one.
- Only add a symbol a consumer imports today (the template, a wave-1 package, or a registry row).
- A kind base assigns no fields in its constructor and keeps no state (0294 decision 25); brands are `declare`d,
  type-only `~kind` and `~brand` keys.
- `mintPublicId` is the one public-id minter (ADR 0135, STA-1380); its only state is the last millisecond and random
  bits, which keep one process's ids in minting order. Keep the lowercase UUIDv7 form: ids are stored and compared.
- `Enum.of` codes are snake_case except a tool-owned value (`HttpMethod`), which keeps the tool's spelling.
- A new `DataClassification` code is appended, never inserted or renamed: codes are stored, and stored checks
  (`@stackra/access-log`'s `t.dataClassification`) list them literally. It gets its row in `DATA_CLASSIFICATION_EFFECTS`
  in the same change (ADR 0540); a row is never loosened, and a new effect gets its ranks in `DATA_CLASS_EFFECT_RANKS`.
- `Duration` values are canonical ISO 8601 strings; keep `Duration.*` pure, because gen evaluates them in defaults.
  `Duration.parse` also reads the short form (`"200ms"`, `"6h"`); no package declares another interval string.
- `earliestSunset`, `deprecationProblem` and `sunsetReached` are the one deprecation window (ADR 0131 decision 4,
  0136 decision 4, 0177 decision 6; STA-2836): `@Deprecated` and gen both call them. A new window rule changes them,
  never a copy.
- `RetryPolicy` and `backoffDelay` are the one retry shape and formula (stackra-223). A package keeps its defaults as
  a frozen constant and passes them in; it never declares another policy type or backoff formula. `Backoff` codes are
  stored on jobs and automation documents: append, never rename.
- `Bulkhead` and `CircuitBreaker` are the one concurrency limit and the one circuit breaker (STA-1467). They are in
  memory, never throw while running and take time as epoch milliseconds from the caller; the caller raises its own
  refusal. A new admission limit or breaker builds on them instead of a fresh one.
- `Tracer` and `Metrics` are ports with no-op drivers here; their OTLP drivers live in `@stackra/logger`. Span and
  metric attributes are `TraceAttributes`: ids and codes only. `TraceCarrier` is mutable on purpose (filled by the
  server app's guard step after `continueTrace` began).

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only. Imports leaving a folder use the `#core/*` alias.
- No `enum`, no `#private` fields, no parameter properties (`erasableSyntaxOnly`), no `*.stories.*`.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## Tasks

`pnpm turbo run <task> --filter=@stackra/contracts` — `build`, `typecheck`, `lint`, `test`, `test:coverage`,
`format`, `format:check`, `clean`.

## PII

| Data | Where | Handling                                                                                    |
| ---- | ----- | ------------------------------------------------------------------------------------------- |
| None | —     | Types only: `Actor`, `Email` and `VerifiedPrincipal` describe personal data but store none. |
