---
"@stackra/app": patch
"@stackra/gen": patch
"@stackra/iam": patch
"@stackra/logger": patch
"@stackra/container": patch
"@stackra/actions": patch
"@stackra/database": patch
"@stackra/locking": patch
"@stackra/outbox": patch
"@stackra/scheduler": patch
"@stackra/workflow": patch
"@stackra/scope": patch
"@stackra/tenancy": patch
---

Close four gaps a Workers service hit at run time (ADR 0542, STA-3397).

`@stackra/gen`: the Workers wiring keeps a `./server` driver that declares `runtimes: ["node", "worker"]`, as it keeps
such a `./node` one (ADR 0542 decision 5, amendment of 2026-12-07). Without it a service on Workers had no
`JsonWebKeys` source, so every bearer token failed, and the edge header guard had no signing keys or nonce store.

`@stackra/app`: the `oidc` and `memory` `JsonWebKeys` drivers, the `env`, `secrets` and `memory` `EdgeSigningKeys`
drivers, the `cache` and `memory` `EdgeNonceStore` drivers and the `service` `ClientSession` driver declare that they
run on Workers. After every Worker invocation the runtime also flushes the bound `Logger`, so log lines sent through
the OTLP log reporter leave with the invocation's spans and error reports.

`@stackra/logger`: the channel `Logger` driver has `flush()`, which hands on to a `LogReporter` that buffers (the OTLP
one) and resolves at once for one that does not. It never rejects.

`@stackra/iam`: the `postgres` `PolicySnapshotStore` declares that it runs on Workers, so a service there reads its
policy snapshots through Hyperdrive instead of an empty in-memory store that refused every permissioned call.

`@stackra/container`: the `DriverOptions.runtimes` documentation names `./server` beside `./node`.

Every committed `stackra.manifest.json` now carries `runtimes: ["node", "worker"]` for each driver that declares it
(@stackra/actions, @stackra/app, @stackra/database, @stackra/iam, @stackra/locking, @stackra/outbox,
@stackra/scheduler, @stackra/scope, @stackra/tenancy, @stackra/workflow). Gen reads a dependency's runtimes from its
manifest, so before this a generated Workers wiring kept none of the Postgres drivers the pipeline needs and fell back
to the in-memory ones or left the port unbound.
