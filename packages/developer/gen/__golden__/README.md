# gen golden snapshots

<!--
Stackra file contract:
Purpose: what the golden fixtures are, their layout, and the one command that refreshes the expected output.
Boundary: packages/developer/gen/__golden__ only: fixture data and expected output, never code; the runner is
          src/node/__tests__/golden.test.ts. Every fixture file (inputs and expected output) is covered by this
          contract, since a `.golden` file carries no comment of its own.
Runtime: none (data read by the vitest runner)
Governing contract: STA-1320 (freeze gen's interface); ADR 0294 (decisions 10 and 22); ADR 0295 (decision 5).
-->

These fixtures freeze what `stackra gen` writes and refuses. `src/node/__tests__/golden.test.ts` copies each
fixture's `input/` to `.cache/golden/<fixture>/`, runs `generate` over its members in order, and compares every file
the runs wrote or changed with `expected/`, and the refusals and warnings with `refusals.json` (a warning never stops
the files being written, STA-340). A clean member is also run again with `check: true` and must report nothing stale.
A change to the generated file set, a path, a file's content or a refusal or warning code shows up as a diff here and
needs a deliberate refresh.

## Layout

| Path                                 | Holds                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `<fixture>/input/**.golden`          | the fixture workspace: `pnpm-workspace.yaml`, `runway.yaml` and each member's files            |
| `<fixture>/input/_modules/**.golden` | written as `node_modules/` (stand-in kind bases and packages; git never tracks `node_modules`) |
| `<fixture>/expected/**.golden`       | every file gen wrote or changed, at its path in the workspace                                  |
| `<fixture>/refusals.json.golden`     | the refusals and warnings (`severity`): member, code, file and subject; `[]` when clean        |

Every file ends in `.golden` so tsc, oxlint, oxfmt, knip and the validator never read fixture code or generated output
as repository code; the runner strips the suffix. Absolute paths are written as `<workspace>`. The nested
`.gitignore` keeps a docs app's `.stackra/site/` tracked here.

A refusal fixture names a `base` in the runner's `FIXTURES` table and overlays a few files on that base's input.

## Fixtures

| Fixture                    | Members (run order)                       | Covers                                                                                                                                                                       |
| -------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `service`                  | `services/shop`                           | a service: config, port and driver, enum, schemas, permissions, action, refusal, event, listener, models, Encore app                                                         |
| `package-drivers`          | `packages/shop`                           | a package with a port, two drivers and the config that selects one                                                                                                           |
| `app-clients`              | `services/channels`, `apps/web`           | an app injecting a service's generated client                                                                                                                                |
| `docs`                     | `apps/handbook`                           | a docs app: the `.stackra/site/` Mintlify root                                                                                                                               |
| `consumer`                 | `services/catalogue`, `services/channels` | a service consuming another service's manifest (client and integration event)                                                                                                |
| `i18n-packages`            | `packages/customers`                      | own lang plus a declared package's lang namespace (`#stackra/i18n`)                                                                                                          |
| `member-module-alias`      | `services/payments`                       | a member keyed `payments` whose dependency `@stackra/payments` ships its own `PaymentsModule`: the generated member module imports it as `ImportedPaymentsModule` (STA-1788) |
| `cross-app-consumer`       | `services/catalogue`, `services/channels` | the `consumer` fixture plus a listener of a contract-only producer's event: the inbox route, its Encore `api.raw` adapter and key table (STA-1910) |
| `cross-app-producer`       | `services/shop`                           | the `service` fixture plus a runway `events` block: the manifest `relay` section, the relay config and the cross-app relay loop (STA-1910) |
| `contracts-port-host`      | `services/shop`                           | the `service` fixture plus a service injecting `FileSystem` from `@stackra/filesystem/contracts`: the package stays hosted, so its memory driver binds the port; a `DriverName<LogReporter>` field from `@stackra/logger/contracts` keeps `console` and `otlp` |
| `otlp-tracing`             | `services/shop`                           | the `contracts-port-host` fixture plus a runway that names an OTLP collector for production and a logger manifest with its `Tracer` driver: `#stackra/tracing` and a server entry that hands `createApp` `withTracing(wiring)` (A8) |
| `typed-endpoints`          | `services/shop`                           | the `service` fixture in typed Encore mode with an `actor` function and an anonymous GET query: `api<Input, Output>()` endpoints typed by the wire types, `answerTyped` in `http.ts` (STA-2934) |
| `package-routes`           | `packages/shop`                           | the `package-drivers` fixture plus react and native routes: the package's `Routes` ref table, `#stackra/routes` (keys as `ui.routes`) |
| `refusal-reader`           | `packages/shop`                           | shape, file and class refusals of the source reader                                                                                                                          |
| `refusal-shim-authored`    | `packages/shop`                           | `shim_authored` (root `vitest.config.ts`, `tsdown.config.ts`)                                                                                                                |
| `refusal-tool-reason`      | `packages/shop`                           | `tool_reason_missing`                                                                                                                                                        |
| `refusal-encore-stray`     | `services/shop`                           | `encore_app_stray`                                                                                                                                                           |
| `refusal-encore-missing`   | `services/shop`                           | `encore_app_missing`                                                                                                                                                         |
| `encore-host-app`          | `services/shop`                           | the `service` fixture inside an existing Encore app (`services/encore.app` with its package.json, a hand-written `services/plain`): no member `encore.app`, the app's tsconfig.json `paths` block of the members' `#` imports (STA-2932) |
| `refusal-endpoint-collision` | `services/shop`                           | `endpoint_collision` (a written route of the derived route's shape, STA-340); no `openapi.json`                                                                              |
| `refusal-identity-changed` | `services/shop`                           | `identity_changed` (a locked action key and permission key changed without `@Renamed`)                                                                                       |
| `adopted-encore-names`     | `services/shop`                           | the `service` fixture converted from a hand-written Encore app (`legacy-encore.ts.golden`): `defineService({ encore })` keeps its service, database, topic, subscription and CronJob names and its routes (`paths.prefix`), locked as `adopted` in the manifest (STA-2933) |
| `refusal-encore-name-changed` | `services/shop`                        | `identity_changed` (the committed manifest locked other database and topic names than the service now derives, STA-2933)                                                     |
| `encore-resources`         | `services/shop`                           | the `service` fixture plus runway `config.cache.driver: encore`, two `@Secret` fields and a public and a private `.bucket.ts`: the Encore `cache.ts` (cluster and keyspaces), `secrets.ts` (`secret()` per name) and `buckets.ts` (a `Bucket` per class, handed to the `encore_bucket` disk), with the cluster, a keyspace, a bucket and a secret adopted from an existing app (STA-2935) |
| `encore-shared-cluster`    | `services/shop`, `services/billing`       | the `encore-resources` fixture plus a second service, billing, on the Encore cache driver: the shop declares the adopted `academorix` cluster with its policy, billing adopts it `declared: "elsewhere"` and references it with `CacheCluster.named` (two services, one cluster, STA-2935) |
| `refusal-encore-name-not-inline` | `services/shop`                     | `encore_name_invalid` (`defineService({ encore: NAMES })`, a reference gen cannot read, on a first conversion; nothing written, STA-2933)                                    |
| `refusal-encore-argument-not-static` | `services/shop`                     | `encore_name_invalid` on `defineService` (`defineService({ encore })`, a shorthand that is not static data, on a first conversion; never read as `{}`; nothing written, STA-2933) |
| `refusal-docs-misplaced`   | `apps/handbook`                           | `docs_source_misplaced`                                                                                                                                                      |
| `refusal-docs-config`      | `apps/handbook`                           | `docs_config_invalid`                                                                                                                                                        |
| `refusal-client-unknown`   | `services/channels`                       | `client_service_unknown` (the producer has no manifest yet)                                                                                                                  |

## Refresh the expected output

On ci-box only (nothing runs on the Mac), from the repository root:

```sh
UPDATE_GOLDEN=1 pnpm --filter @stackra/gen exec vitest run src/node/__tests__/golden.test.ts
```

Then review the diff of `__golden__/` like code and commit it. Without `UPDATE_GOLDEN=1` the same command compares, and
it is part of gen's `test` task, so every gate run checks it. A fixture with no `refusals.json.golden` fails with this
command in its message.
