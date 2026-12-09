# AGENTS — @stackra/runway

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/runway: where code goes, the schema, deploy, secrets and event fan-out rules, PII.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0296; ADR 0352; ADR 0002 (2026-10-27 amendment, the `mintlify` provider); ADR 0400; ADR 0444 (`providers.tools`); ADR 0441; ADR 0439 (the mobile job); ADR 0545 (white-label store accounts); ADR 0441 as amended (D17 brand step, D19 capture job); ADR 0453 (`providers.npm`); ADR 0437 and app-shells 5.3, 15.7, 16.3, 16.4, 16.7 (the publish step); STA-863; STA-2860 (the masked deploy log); ADR 0260 (decision 4: the relay fan-out
                    is gen's).
-->

Runway format version 3 (ADR 0296) as code. Member at `packages/developer/runway` (`tier:lib`). Entries `.` and
`./node`, plus the `schema/{root,app,service}.json` assets, byte copies of `tools/schemas/runway-*.schema.json`
(ADR 0127, 2026-10-24 note). The `runway` binary (`src/node/runway.ts`; root alias `pnpm runway`) runs
`RUNWAY_COMMANDS` on `@stackra/console` (ADR 0506 decision 8): plan, deploy, promote, rollback, status, validate, drift
and `secrets sync` (ADR 0170, ADR 0352, STA-268), and `env check` (ADR 0173 amendment 2026-11-04, STA-2104: names
only, never a value). A command class lives in `src/node/commands/runway-<name>.command.ts`
and only parses and prints; the work stays in the functions it calls.

## Where code goes

| You are writing…                        | It goes in…                                 |
| --------------------------------------- | ------------------------------------------- |
| A runway zod schema (internal)          | `src/core/constants/<name>.constant.ts`     |
| An enum                                 | `src/core/enums/<name>.enum.ts` (`Enum.of`) |
| An error                                | `src/core/errors/<name>.error.ts`           |
| An isomorphic function (no Node import) | `src/core/functions/<name>.function.ts`     |
| A Node-only function (reads files)      | `src/node/functions/<name>.function.ts`     |
| A port (the deploy provider)            | `src/core/ports/<name>.port.ts`             |
| A deploy provider driver (runs a CLI)   | `src/node/drivers/<name>.driver.ts`         |
| A Node-only driver's config             | `src/node/config/<name>.config.ts`          |
| A test                                  | `__tests__/<name>.<kind>.test.ts` beside it |

## Rules

- `.` stays bundle-safe: no static `node:*` import; the dev facts file is read through `process.getBuiltinModule`.
- The canonical schemas are `tools/schemas/runway-<kind>.schema.json`, owned by main: never edit `schema/<kind>.json`
  by hand; `cp` the canonical file (`pnpm validate` checks the bytes) and change the zod to match (the
  `runwayJsonSchema` test compares them).
- A provider prints progress through its own masked log: every line it prints, a command's streamed output (`onLine`)
  and a failed command's message pass through `maskSecrets` with every secret value the deploy holds (STA-2860). Never
  print a raw `onLine` line or error, and give a new secret source to the mask before its first command runs.
- Agents never call `deploy`, `promote` or `rollback` against a real provider, and never run `git push encore://`,
  `eas build`, `eas update` or a push of a docs deploy branch: tests use fake command runners; a real run is the deploy workflow's (ADR 0352 d6).
- The `mintlify` provider publishes a docs app's generated `.stackra/site/` to `targets.mintlify.branch`; it reads
  no Mintlify key (the GitHub app deploys the branch) and never pushes `src/` (ADR 0002 amendment, STA-1316).
- The `cloudflare-workers` provider never smokes by override a version outside the current deployment (Cloudflare routes
  such a request to the version serving): it stages the new version at 0% first, and every smoke step asserts the
  answering version is the one under test (`servedVersionProblem`; `x-stackra-version` or `/-/version`, STA-2786).
  Never drop that assertion or make a status-only smoke pass a step. Only `verify` may accept an answer naming no
  version (a version older than the proof), and only when Cloudflare's deployment shows the recorded version at 100%.
  Only a 100% step's deployment message is a bare SHA (`current` reads it); core `rollback()` rolls back every target
  before it throws.
- `providers.npm.registry` is the one registry setting (ADR 0453): never hard-code a registry URL in code or a
  member's `publishConfig`; the release workflow passes it to `runway-npm.yml` as its `registry` input.
- A provider driver's HTTP call goes through `providerFetch(name, timeout?)` (`outboundFetch` with the configured
  `RunwayConfig.providerTimeout`, 30 s, or `uploadTimeout`, 60 s, for a Worker bundle upload), never the global `fetch`
  or an `AbortSignal.timeout` of its own (ADR 0260 amendment 2026-12-09, STA-3923; the `stackra/no-raw-fetch` rule).
  A new driver exposes `fetch: typeof fetch = providerFetch("runway.<what>")` so a test replaces it.
- Provider settings are runway data (`targets.<destination>`, `environments.<env>.encore|mobile`, a dedicated
  deployment's own blocks); a provider never hard-codes a branch, channel or profile.
- The engine-cloud app id is `RunwayConfig.encoreApp` from `STACKRA_RUNWAY_ENCORE_APP` only (the runway file's
  engine block is removed in 0.34.0; the destination is kept unlisted for one internal host mode, never offered).
- The image step (`publishImage`, `verifyImage`, ADR 0174, STA-609) runs `encore build docker` only from the deploy
  and release workflow `runway-image.yml` (ADR 0168 decision 2), never in a gate. It signs and verifies a digest, never
  a tag; a base not pinned by digest and a key file are refused; a keyless verify always pins the caller's ref (main
  unless named) and a KMS signature never reaches the public Rekor log; settings live in `IMAGE_SUPPLY_CHAIN_SETTINGS`
  and tool versions only in the workflow. Agents never push or sign a real image; tests use fake command runners.
- Event fan-out is gen's (`.stackra/encore/<member>/events.ts` and a relay service's `relay.ts`), never a runway key:
  do not add per-service subscriber lists to a runway; document topology effects in the README's fan-out section.
- `providers.tools` (the per-region self-hosted tools stack, ADR 0444) stays an open provider block here;
  `@stackra/infra-tools` owns its schema. Do not type it in the root zod or the canonical schema.
- `surfaces.ops.contributes` stays declarative: a package name or entries over registered block ids with data props;
  never add a component, entry, script or module-path key to it (app-shells 16.7). Asset paths stay inside `assets/`.
- The repository index table lives only in the root runway's `environments.dev.lanes.repos`; do not copy it into
  code or another file. A new dev port field must be added to `checkPorts` so duplicates keep failing.
- The mobile job (`runMobileJob`) strips capabilities at build time from the template line's `capabilities.json`;
  never hard-code a capability, module, plugin or permission here (the one exception is `AD_ID_PERMISSION`, blocked
  unless an enabled flag lists it), and never hide a feature at run time instead. It
  never lets a white-label variant through under the platform's App Store account, nor its Google Play account while
  `whiteLabel.platform.playMemberBinaries` is off (ADR 0545 decision 6, STA-3734): no record or `buildOnly`
  unlocks it, and a new check joins `whiteLabelAccountProblems` with its own test. Under a scope's own accounts it
  fails closed without the `connections` port or the Requirements Center gate. Platform team ids and distinctness
  questions are runway data, never code. It takes store accounts resolved (`storeAccountsOf`,
  @stackra/infra-mobile); it never reads a store key.
- Mobile onboarding (`onboardMobile`, ADR 0482) reaches Apple, Google Play, Expo, Google Cloud, Firebase and Sentry
  only through its ports (`src/core/ports/`); each has a real driver and a `Memory…` driver in
  `src/node/drivers/`, and a new store call gets both. Drivers read secrets by NAME from the job's environment per
  request (`secretOf`) and send them only inside it (`requestJson` never puts a header or body in an error). Runway
  never generates or holds a signing credential (EAS does); the one key it creates (FCM v1) goes only to EAS
  from a local and is never returned, logged, stored elsewhere or written to disk (ADR 0525). A set store id is never changed.
- The one entitlement written from runway data rather than a capability is Sign in with Apple: `apple` in
  `mobile.<app>.signIn.social` sets `usesAppleSignIn` and `com.apple.developer.applesignin` (STA-1578). A social list
  without `apple` is a schema refusal (App Store guideline 4.8); keep that refine and both JSON schema copies in step.
- The brand step (`runBrandStep`) runs the @stackra/brand-kit binary and never imports the kit; output codes and
  folders live in `BRAND_STEP_SETTINGS`. Generated brand files stay under `.stackra/brand` and are never committed:
  `committedBrandOutputs` fails the step on any tracked file a kit manifest lists. Do not edit @stackra/brand-kit from
  here; a white-label run reads the scope's theme only as a kit folder another job wrote.
- The capture job (`screenshotCaptureJob`) is plain data printed before it runs; `runScreenshotCapture` runs it on a
  Mac CI runner only. Defaults live in `SCREENSHOT_CAPTURE_DEFAULTS`; app, locale and screen ids are checked before
  they become paths.
- The publish step (`publishProduct`, `publishShell`, `promoteCanary`) writes the edge KV copy only through the
  `EdgeKvWriter` port (@stackra/app `./contracts`) and only platform rows: never a scope's `host:`, `boot:` or
  `wellknown:` row (the edge projector's). Every check runs before the first upload or write. Thresholds, windows,
  folders, commands and headers live in `EDGE_PUBLISH_SETTINGS`; a timer alone never promotes a canary. Agents never
  run `wrangler kv` or `wrangler r2` against a real namespace or bucket: tests use `MemoryEdgeKv` and fake runners.
- An approval or "CI only" is proved by the job's GitHub OIDC token (`proveGithubJob`), never by a flag, an
  environment variable such as `GITHUB_ACTIONS`, or a caller's word (ADR 0523, STA-2100).
- `checkActionStores` restates the actions store names (`ACTION_STORE_PORTS`, `DURABLE_ACTION_STORES`) instead of
  importing @stackra/actions; change them with `StoresConfig`. It checks only the stores a member's committed
  manifest binds, requires a driver the manifest lists as a candidate of the port, and never checks `dev` (STA-2798).
- A destination needs a driver: `checkDestinations` and `DRIVEN_TARGETS` list them; a new driver adds its destination
  there (owner decision O8).
- A runway holds secret names only. `definesFor` inlines public vars (`VITE_`, `EXPO_PUBLIC_`, `RENDERER_VITE_`) and
  never the TLS paths.
- A provider takes `RunwayConfig` (`src/config/runway.config.ts`, key `runway`) by constructor type, never an options
  object (gen's `token_not_a_class`); its `run` field is the command runner a test or a dry run replaces.
- A provider's verify reads a deployment's health at `/readyz` (@stackra/app's readiness route), never `/healthz`
  (liveness only); the `encore-cloud` driver's `fetch` field is the HTTP client a test replaces. Verify reports down,
  it never throws.
- A service's pool size is runway data: `database.poolBudget` is what all its instances hold together, and
  `poolMaxOf` is the only place that divides it by the group's `instances.max` (ADR 0473). Never put a pool size in a
  provider or in code.
- A preview's database source is runway data (`environments.preview.shared.database.from`, `profile`, `branch`),
  read only through `previewDatabaseOf`. Branching runs the service's own CLI (`neonctl`) behind
  `PreviewDatabaseBrancher`; never pass an API key as an argument and never log a connection string.

## PII

None. A runway holds resource declarations, public vars and secret names; never a secret value or a person's data.
