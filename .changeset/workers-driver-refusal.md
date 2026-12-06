---
"@stackra/gen": patch
"@stackra/vitest-config": patch
---

Fail loudly where a Workers service would run on the wrong driver (ADR 0542 decision 5, STA-3397).

`@stackra/gen`: the Workers wiring refuses the run with `worker_driver_not_loadable`, naming the port and the driver,
when a port's production driver is one a Worker cannot load: the engine's default for it (a follow-the-system or
forced driver), its only driver, the driver Runway's config selects for a Workers environment, a choice the engine
leaves open that the Workers filter would narrow to one driver (a `memory` store in production), or a port the engine
binds and the Worker cannot. Before this the Workers wiring kept whatever driver was left, or left the port unbound,
without a word. `emitWorkerFiles` answers `{ files, errors }`, and `generateMember` writes nothing when it refuses.

`@stackra/vitest-config`: `startWorkerHarness` starts the Worker with Miniflare 5's options, the version wrangler
4.148 locks: one `workers` entry whose `config` holds the module manifest, typed `env` bindings, the Durable Object
`exports` on SQLite storage and the queue consumer `triggers`.
