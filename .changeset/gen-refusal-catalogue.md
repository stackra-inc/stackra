---
"@stackra/gen": minor
"@stackra/cli": minor
"@stackra/mcp": minor
"@stackra/repo-checks": patch
---

Gen publishes a catalogue of its refusal codes (STA-3294 question 8). `REFUSAL_CATALOGUE` in `@stackra/gen` is the one
source of truth: every code gen can refuse or warn with has a one-line summary, the cause, the fix, its phase and its
severity (`refusal`, `staged` or `warning`). A test reads gen's source for emitted codes outside it.

**Type change:** `GenError.code` narrows from `string` to `RefusalCode` (a key of the catalogue), and
`STAGED_REFUSAL_CODES` to `ReadonlySet<RefusalCode>`, so a code cannot be emitted without an entry. Code outside gen
that builds a `GenError` with a plain `string` code no longer type-checks: use a catalogued code literal (`as const`
on an object literal) or a `RefusalCode`.

- `@stackra/gen` ships the catalogue as `refusals.json` (exported as `@stackra/gen/refusals.json`) and exports
  `refusalDocument`, `renderRefusalsPage`, `REFUSAL_PHASES`, `REFUSALS_DOCS_URL` and the `Refusal*` types. Each code
  links to its anchor on the new docs page `/build/refusals`.
- `stackra refusals` writes `refusals.json` and the docs page from the catalogue; `stackra refusals --check` and
  `stackra validate --repository` fail when either drifts.
- `stackra mcp` serves the catalogue offline and read-only: the `refusal_explain` tool (one code's cause and fix, or
  every code without one; codes are at most 64 characters), the `stackra://refusals` index (code and summary) and the
  `stackra://refusals/{code}` template. The `explain-refusal` prompt quotes the catalogue entry of a gen code. The
  tool, the resource and the prompt normalise a code the same way.
- `stackra refusals --check` reports "not applicable" in a repository without the gen package.
- `@stackra/repo-checks`: `MUST_STAY_JSON` lets `packages/developer/gen/refusals.json` stay strict JSON.
