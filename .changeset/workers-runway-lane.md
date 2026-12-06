---
"@stackra/runway": minor
"@stackra/cli": minor
"@stackra/vitest-config": minor
"@stackra/gen": minor
"@stackra/infra-cloudflare": minor
---

Cloudflare Workers is a Runway destination for generated Stackra services (ADR 0542, STA-3397). A
`targets.cloudflare-workers` member with a `service` block ships under `services` and keeps no hand-written
`wrangler.jsonc`: `renderWorkerBindings` and `renderWorkerServiceConfig` render its Hyperdrive, queue producers and
consumers (limits for all queues, then per queue, with dead letter queues, each name prefixed with the environment by
`queueNamePrefixOf` so staging and production never share a queue), R2, KV, Durable Objects with one migration
per class, Cron Triggers, Secrets Store, version metadata and placement from gen's facts and its settings, ids read from
the deploy job's environment by env var name. `workerServiceSteps` plans the export and the Postgres migrations over the
direct database URL before the upload. The Workers provider exports the build through gen (injected by the CLI),
migrates, uploads with the rendered config, names the Worker in every wrangler command, smokes the service's `/healthz`
and `/readyz` on its Custom Domains when it lists no smoke of its own, moves its triggers with `wrangler triggers deploy`,
and reads the live Durable Object classes and migration tag so a deploy whose classes are all live keeps the staged
rollout. Worker settings gain `placement`, `logpush` and `tailConsumers`; the hosting preset `cloudflare` sends services
and web apps to Workers; `SERVICE_TARGETS` includes `cloudflare-workers` for its service members; `secretSyncPlan` gives
those services the writer `cloudflare-workers`. The CLI adds `stackra create --target workers`,
`stackra runway workers:export`, the `worker` test tier (`stackra test --tier worker`) and the Workers build of a service
(`wrangler deploy --dry-run` on the exported config); the consumer gate gains a `test:worker` step and a
`scaffold-workers` product, and the testbed a `workers` preset. `@stackra/vitest-config/worker` adds `workerTier`,
`startWorkerHarness`, `workerHarnessFromBuild` and `workerTestDatabase` (Miniflare from the member's wrangler); gen writes
`.stackra/vitest.worker.config.ts` for a member with a `.worker.test.ts` and a worker smoke test for a service sent to
Workers, and the unit tier leaves `.worker.test.ts` files out. `@stackra/infra-cloudflare/node` adds
`workerServiceResources` (queues, dead letter queues and the Hyperdrive configuration from the same facts). Nothing
changes for a service no environment sends to Workers.
