# AGENTS — @stackra/testing

The generic test kit. Member at `packages/developer/testing` (`tier:lib`), in the programming model v3.1 shape
(ADR 0294, 0305), placed by ADR 0127 and shaped by ADR 0269.

## Rules

- Entries `.` (`src/core/`), `./react` (`src/react/`), `./native` (`src/native/`), `./e2e` (`src/e2e/`, ADR 0269
  decision 6) and `./node` (`src/node/`, the load tier's kit: `serveLoadTarget`, `runK6`, `soakLoad`; ADR 0182
  decision 4, STA-317). `./contract` is added only when something imports it (owner decision 14).
- `.` is generic (ADR 0269 decision 2): its only runtime edge is the `vitest` peer. No workspace import, no domain
  type, nothing that knows a module, action, permission or event. `src/__tests__/package-boundary.test.ts` checks it.
- `./react`, `./native`, `./e2e` and `./node` import no `@stackra/*` package, and no `@stackra/*` package is a dependency of any
  kind (only the `*-config` presets as dev dependencies): every package's tests depend on this one, so any edge back
  is a cycle in the turbo graph. Route helpers come from `@stackra/navigation/testing` directly. Third-party edges
  (Testing Library, React, React Native, Playwright, axe) are optional peers. Entries import `.` internals one way and
  never each other, so the small wrapper helper is kept in each.
- No house provider here: the renders take `providers` and `wrapper`, and framework packages compose theirs. The route
  helpers are implemented in `@stackra/navigation/testing`, never copied here.
- `./node` runs k6 as a child process and never k6 code in node: the k6 script is a string it writes to a temporary
  file. Its unit tests run a stand-in k6 (a shell script), never real k6; the `.load.test.ts` files of the packages under
  load run the real one and skip without it.
- `./e2e` runs in the Playwright runner only; its unit tests cover the pure parts (`e2ePreset` with
  `@playwright/test` mocked, endpoint matching, the axe gate) and never load Playwright under vitest.
- Domain helpers never come here: they go in the owning package's `./testing` entry (ADR 0269 decision 3).
- The fault-injection kit (`injectFaults`, `postgresFault`, `InjectedFaultError`; ADR 0182 decision 4) stays generic:
  its default error is a plain `Error`, never a refusal, and `postgresFault` builds SQL only (it imports no database
  driver). A domain refusal comes from the test through a rule's `error`.
- Re-export vitest's objects except `vi`; never wrap or copy them, so `expect.extend` acts on the consumer's instance.
  `vi` is imported from `vitest` directly: vitest hoists `vi.mock` only for that import (ADR 0269 decision 4, note of
  2026-10-24), and a re-export would offer an un-hoisted path.
- `src/__tests__/mock-hoisting.test.ts` is the gate of ADR 0269 decision 4. If it fails, stop and go to the owner;
  never fall back to global `vi`.
- One declaration per file (ADR 0305); a file opens with the Stackra file contract and every export carries TSDoc.
- Tests sit in `__tests__/` beside the subject and import the runner from `@stackra/testing`.

## PII

| Data | Where | Handling                               |
| ---- | ----- | -------------------------------------- |
| None | —     | This package handles no personal data. |
