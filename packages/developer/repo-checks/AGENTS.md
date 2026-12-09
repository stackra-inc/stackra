# AGENTS — @stackra/repo-checks

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/repo-checks: where a check goes and the rules that keep checks portable.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0282 (decision 3); ADR 0294; ADR 0305 (one declaration per file).
-->

The repository checks `stackra check` runs (ADR 0282 decision 3). Member at `packages/developer/repo-checks`
(`tier:lib`), in the programming model v3.1 shape (ADR 0294, 0305).

## Where code goes

| You are writing…                       | It goes in…                                                       |
| -------------------------------------- | ----------------------------------------------------------------- |
| A check (text in, finding strings out) | `src/node/functions/check-<name>.function.ts`, pure               |
| A phase runner (reads the repository)  | `src/node/functions/<phase>-findings.function.ts`                 |
| A table the checks read                | `src/node/constants/<name>.constant.ts`                           |
| A type                                 | `src/node/types/<name>.type.ts`                                   |
| A test                                 | `__tests__/<subject>.test.ts` beside it                           |
| The export                             | a line in the stand-in barrel `src/node/index.ts` (until STA-339) |

## Rules

- A check is pure: it takes paths and texts and returns finding strings (`path: message` or `path:line: message`,
  ending with the ADR in parentheses where one governs). Only the runners read the disk or run git and pnpm.
- A missing or broken git never crashes a phase: `readRepoContext` falls back to `walkRepoFiles` (a walk honouring
  `.gitignore`).
- A check that changes behaviour changes its test in the same commit; the cases moved from `tools/scripts` stay.
- Erasable TypeScript only (no enums, namespaces or parameter properties). Every type-only import is `import type`.
- `DEV_ONLY_DEFAULTS_BASELINE` is a ratchet like `RAW_SQL_BASELINE`: drop an entry when its field is refused with
  `refuseDevOnly`, never add one. `DEV_ONLY_DEFAULTS_ALLOWED` takes an entry only with a reason a reviewer can check
  (ADR 0541, STA-3944).
- No test source holds an import string the `imports` check would flag; build such strings with a quote variable.
- `RAW_SQL_BASELINE` is a ratchet: lower a file's count when its raw SQL calls get their `// raw-sql:` reasons, never
  raise one or add a file; a new call gets its reason instead (ADR 0160, stackra-288).
- `SYSTEM_ACTOR_ALLOWED` lists the runtime source files (`packages/runtime/*`) reviewed to make a platform actor
  (`ActorKind.System`), each with a line count and the reason that work is the platform's own; `system-actor-fallback`
  (ADR 0495 amendment of 2026-12-09, STA-3981) fails any other. Never add a file whose actor can come from wire input;
  an inbound envelope with no trusted actor is refused or runs as `ActorKind.Anonymous`.
- The spec checks are retired with the spec gate (owner's ruling of 2026-12-04); do not add a spec, tier, lane or plan
  check back. `SPEC_PATTERN` is the test-placement rule for `.spec.` file names and stays.
- One declaration per file (ADR 0305); a file opens with the Stackra file contract and every export carries TSDoc.
- No `@stackra-pro/*` member or dependency in figentra/stackra (ADR 0461): `checkMember` refuses any `@stackra-pro/*`
  dependency in every member, apps included (`PRO_SCOPE`), and HeroUI Pro everywhere (`PRO_DEPENDENCIES`, ADR 0469). Pro
  packages and their publishing checks live in figentra/stackra-pro.

## PII

| Data | Where | Handling                               |
| ---- | ----- | -------------------------------------- |
| None | —     | This package handles no personal data. |
