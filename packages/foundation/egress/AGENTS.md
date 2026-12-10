# AGENTS — @stackra/egress

The SSRF-safe egress guard. Member at `packages/foundation/egress` (`tier:lib`), in the programming model v3.1 shape
(ADR 0294, 0305). Entries `.` and `./testing`. Decision record: ADR 0546; the floor is ADR 0543 decision 4.

## Where code goes

| You are writing…                       | It goes in…                                 |
| -------------------------------------- | ------------------------------------------- |
| An enum                                | `src/core/enums/<name>.enum.ts` (`Enum.of`) |
| A function (public or internal helper) | `src/core/functions/<name>.function.ts`     |
| An error                               | `src/core/errors/<name>.error.ts`           |
| A constant                             | `src/core/constants/<name>.constant.ts`     |
| A type                                 | `src/core/types/<name>.type.ts`             |
| A test fake                            | `src/testing/fakes/<name>.fake.ts`          |
| A test                                 | `__tests__/<name>.<kind>.test.ts` beside it |

## Entries and barrels

- `src/core/index.ts` and `src/testing/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339);
  add every new public file to them and to the export list in `src/core/__tests__/index.test.ts`.

## This package

- **The floor only grows.** Never remove a range from `isFloorHost`; a deployment adds its own with `floorHosts`, and a
  platform-declared private name is a call site's `trustedHosts`, never a change here.
- **Check every address, pin the first.** A name with one floor address among public ones is refused; the Node runtime
  connects to the first checked address with the name kept for SNI and `Host`.
- **Redirects are manual.** No runtime follows a redirect; `egressFetch` follows them within `maxRedirects` and runs the
  whole check again for each hop.
- **No timeout, no retry here.** Those belong to the shared outbound-call function (STA-3923); this package is its
  terminal fetch (`egressTransport`), never a parallel client.
- **No static `node:*` import.** The `.` entry is bundled for Workers and browsers; Node builtins are reached through
  `process.getBuiltinModule` at call time.
- **Refusals name the host and the reason only**, never the path, query, headers or a credential.
- Tests never reach DNS or a real host: they pass a `fakeEgressRuntime`; the Node runtime's test talks to a loopback
  server it starts.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only. Imports leaving a folder use the `#core/*` alias.
- No `enum`, no `#private` fields, no parameter properties (`erasableSyntaxOnly`), no `*.stories.*`.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## Tasks

`pnpm turbo run <task> --filter=@stackra/egress` — `build`, `typecheck`, `lint`, `test`, `test:coverage`, `format`,
`format:check`, `clean`.

## PII

| Data          | Where      | Handling                                                                  |
| ------------- | ---------- | ------------------------------------------------------------------------- |
| Request URLs  | in memory  | never logged; a refusal carries the host only                             |
| Request bodies| in memory  | read into memory only when a redirect may replay them; never stored       |
