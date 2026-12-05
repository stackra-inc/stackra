---
"@stackra/gen": minor
"@stackra/cli": minor
"@stackra/mcp": minor
---

Gen publishes a catalogue of its refusal codes (STA-3294 question 8). `REFUSAL_CATALOGUE` in `@stackra/gen` is the one
source of truth: every code gen can refuse or warn with has a one-line summary, the cause, the fix, its phase and its
severity (`refusal`, `staged` or `warning`). `GenError.code` is now typed `RefusalCode` (a key of the catalogue), so a
code cannot be emitted without an entry, and a test greps gen's source for inline codes outside it.

- `@stackra/gen` ships the catalogue as `refusals.json` (exported as `@stackra/gen/refusals.json`) and exports
  `refusalDocument`, `renderRefusalsPage`, `REFUSAL_PHASES`, `REFUSALS_DOCS_URL` and the `Refusal*` types. Each code
  links to its anchor on the new docs page `/build/refusals`.
- `stackra refusals` writes `refusals.json` and the docs page from the catalogue; `stackra refusals --check` and
  `stackra validate --repository` fail when either drifts.
- `stackra mcp` serves the catalogue offline and read-only: the `refusal_explain` tool (one code's cause and fix, or
  every code without one), the `stackra://refusals` resource and the `stackra://refusals/{code}` template. The
  `explain-refusal` prompt quotes the catalogue entry of a gen code.
