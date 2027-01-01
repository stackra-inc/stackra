# @stackra/testing

## 0.39.0

No changes in this release.

## 0.38.0

No changes in this release.

## 0.37.1

No changes in this release.

## 0.37.0

### Minor Changes

- d855108: A production watch for every member app (STA-3695, lifted from Tanel's launch watch). Uptime monitors only say a host
  answers; the watch is a read-only Playwright smoke against the live hosts that says the page works, every 15 minutes
  and after each deploy.
  
  - `@stackra/testing/e2e` adds the watch:
    - `prodWatchPreset`: the prod config, one project per locale, device and colour scheme (EN and AR, desktop and
      phone, light and dark).
    - `watchFaults`: page errors, first-party console errors, first-party 4xx and 5xx responses, broken images,
      horizontal overflow and empty headings.
    - `blockWrites`: every first-party write is answered in the browser, so production gets nothing.
    - `faultSignature` and `dedupeFaults`: one fault across variants is one alert, and a quieted fault none.
    - `appendFaults`: the findings file. `fileFaults` and `fileFindings` open one issue per fault, and a repeat comments
      on the open one.
    - `linearFaultTracker`: the Linear driver of the `FaultTracker` port.
  - `@stackra/runway` reads `observability.prodWatch` (`config`, `environments`, `everyMinutes`, `afterDeploy`):
    - `prodWatchPlan(root, environment)` is the watch of one environment, with `PROD_WATCH_DEFAULTS` filled in
      (production, every 15 minutes, after each deploy).
    - `prodWatchUnits` renders its systemd user timer and service.
    - The root JSON schema lists the block.
  - `@stackra/cli`: `stackra deploy` runs the watch once after a deploy of a watched environment. The watch files its own
    faults and never changes the deploy's exit code. The new `stackra prod-watch run --env <environment>` runs it now,
    and `stackra prod-watch units` prints the timer and the cron line.
  - `@stackra/infra-observability` accepts the same block, so a runway that declares a watch keeps its monitors.

## 0.36.1

No changes in this release.

## 0.36.0

No changes in this release.

## 0.35.0

### Minor Changes

- 2738f35: The fault-injection tier of ADR 0182 decision 4 (STA-2841). `@stackra/testing` adds `injectFaults(target, rules)`, which wraps a driver, provider client or fake so the calls the rules name fail before the target acts or after it acted with the answer lost, records every call and can `heal()`; `postgresFault(options)`, the SQL of a row trigger that fails the chosen writes of one table for an integration test; and `InjectedFaultError`, with the types `FaultRule`, `FaultCall`, `FaultTiming`, `FaultInjection`, `PostgresFault`, `PostgresFaultOptions` and `PostgresWrite`. The queue, outbox and payments packages gain `.fault.test.ts` and `.fault.int.test.ts` suites over their at-least-once paths.
  
  Fix in `@stackra/queue`: a store that failed to remove a finished job (or to release a throttled one) was counted as the job's own failure, so the worker retried, dead-lettered and ran the `onDeadLetter` compensation for work that had succeeded. The failure now fails the drain (or the delivery) and the job runs again once its lease lapses, replaying its result under the same Idempotency-Key.
  
  Fix in `@stackra/outbox`: the relay counted a store that failed to delete a delivered message as a failed delivery, so after its last attempt it dead-lettered a message that had been delivered. The failure now fails the tick, no attempt is counted, and the message is delivered again on a later tick (the inbox deduplicates an event by id). A failed cross-app fan-out still counts as a failed delivery.
- bc454f8: The load tier of ADR 0182 (decisions 1 and 4). A `<subject>.load.test.ts` in a package or service serves its subject in
  its own process and drives it with k6, then checks what the subject did with the load and keeps the numbers.
  
  - `@stackra/testing/node` (new entry): `serveLoadTarget` (a loopback HTTP target whose `POST /scenarios/<name>` runs one
    unit of a scenario and times it server-side), `runK6` (one `k6 run` of a built-in script, answering the summary and the
    crossed thresholds), `soakLoad` (an arrival-rate load that `STACKRA_LOAD_RATE` and `STACKRA_LOAD_DURATION` stretch
    into a soak), `k6Binary` (`STACKRA_K6`, else `k6` on `PATH`; a load test skips without one), `writeLoadReport`
    (`<STACKRA_LOAD_REPORT_DIR>/<name>.json`) and the latency helpers.
  - `@stackra/vitest-config/load` (new entry): `loadTier`, which narrows a member's config to the `.load.test.ts` files,
    one file and one test at a time, no retry, a two-hour timeout.
  - `@stackra/gen` writes `.stackra/vitest.load.config.ts` for a member with a `.load.test.ts`.
  - `@stackra/cli`: `stackra test --tier load` runs it in a member; at the workspace root it runs `turbo run test:load --concurrency=1`, so two members' soaks never share the box.
  - `@stackra/actions`, `@stackra/queue` and `@stackra/outbox` gain a `test:load` script and their first soaks: the action
    pipeline, the queue (four workers on Postgres) and the outbox relay (two relays on one lock, on Postgres), each
    checking every unit of work ran exactly once inside its ceilings, plus a backlog-drain test for the queue and the
    relay that measures their ceiling.
  
  The weekly `load.yml` workflow runs the tier with a ten-minute soak per file and uploads the reports; the capacity
  runbook records the measured numbers.

## 0.34.0

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.

## 0.33.1

No changes in this release.

## 0.33.0

### Minor Changes

- 41a5ff0: `./e2e` gains `packageE2ePreset` (the Playwright config of a package: Chromium and `ar-SA` Chromium, Firefox and WebKit opt-in, a Vite page server on port 5199) and `packageE2eVite` (that server's Vite config). `vite` is a new optional peer.
  
  Behaviour change: the `test` of `./e2e` now fails a test whose page logged a console error or threw an uncaught error, so existing app e2e specs that render with console errors start failing. Fix the error, or opt a file out with `test.use({ consoleErrors: "allow" })`.

## 0.32.0

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

No changes in this release.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

No changes in this release.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.1

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.2

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

No changes in this release.

## 0.14.4

No changes in this release.

## 0.14.3

No changes in this release.

## 0.14.2

No changes in this release.

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.1

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.1

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.

## 0.2.0

No changes in this release.

## 0.1.0

### Minor Changes

- e344058: Add the `./e2e` entry: Playwright's `test` with an API-call recorder, `expect` with `toHaveNoViolations`, `axe`,
  `apiCalls`, `seed`, `loginAs`, `evictShell`, `launchDesktop` and the `e2ePreset` config preset (`@playwright/test` and
  `@axe-core/playwright` are optional peers). `./react` now also offers navigation's route helpers `renderRoute`,
  `renderLayout`, `runRouteLoader`, `runRouteSubmit` and `routeMeta` (`@stackra/navigation` is an optional peer).
- 2787c1e: New package: the generic Stackra test kit. Its `.` entry re-exports vitest (a peer dependency) and adds
  `freezeClock` and `freezeIds` for deterministic time and ids, the `Fake` base with `Fake.of(Port)` for test doubles,
  `createMatcher` with an augmentable `Matchers` interface for custom matchers, and `factory` for plain fixture data.
  The `./react` and `./native` entries are thin wrappers over Testing Library: `render` and `renderHook` compose a
  `providers` list and a `wrapper`, `userEvent` runs one session per render, every render is cleaned up after its test,
  and `./native` adds `axe` with the `toHaveNoViolations` matcher. No entry depends on a workspace package, so every
  other package can test through it.
- a65c6bc: Add `testScopeRef(label?, { under })` and `testScopeId(label?, { under })`: stable tenant scope references and ids for
  tests, hashed as `scopeRefOf` hashes them, with no dependency on @stackra/scope.

### Patch Changes

- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.

Written by Changesets on release; never edited by hand.
