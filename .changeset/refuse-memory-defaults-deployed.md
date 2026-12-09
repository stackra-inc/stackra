---
"@stackra/tenancy": minor
"@stackra/app": minor
"@stackra/cache": minor
"@stackra/queue": minor
"@stackra/realtime": minor
"@stackra/filesystem": minor
"@stackra/media": minor
"@stackra/notifications": minor
"@stackra/identity": minor
"@stackra/runway": minor
"@stackra/cli": patch
"@stackra/gen": patch
"@stackra/repo-checks": patch
---

A deployed environment now refuses every dev-only config default that keeps state in one process (ADR 0541, amendment
of 2026-12-09; STA-3944). Each config below gains an `environment` field read from `STACKRA_ENVIRONMENT` only, and
`refuseDevOnly` fails boot in `preview`, `staging` and `production` with `ConfigInvalidError` naming the field, what
the value loses and the runway key to set; `dev` and `test` keep every default.

- `tenancy.tenant_keys`: `driver` `ephemeral` or `memory` (set `secret` or `kms`) and `store` `memory` (set
  `postgres`). Data sealed under a per-process key was unreadable after a restart (ADR 0541 decision 7.2).
- `tenancy.custom_hostnames.driver` `memory` (set `cloudflare`).
- `app.edge.nonces` `memory` (set `cache`, over a shared cache).
- `cache.driver` `memory` (set `valkey`, `postgres`, `durable_object` or `encore`).
- `queue.broker.driver` `memory` (set `valkey`, `topic` or `cloudflare_queues`).
- `realtime.driver` `memory` (set `sse`, `websocket` or `durable_object`).
- `filesystem.disk` `memory` (set `s3`, `gcs`, `r2`, `local` or `encore_bucket`).
- `media.uploader` `memory` (set `http` or `tus`).
- `notifications.driver` `memory` (set `notifications`).
- `identity.approvalChallenges` `memory` (set the records driver your product registers).

`@stackra/runway`'s `WORKERS_PACKAGE_PRESETS` gains `@stackra/realtime` (`realtime.driver: durable_object`), so
`stackra create --target workers` writes it for a service that installs the package. `@stackra/repo-checks`'
`DEV_ONLY_DEFAULTS_BASELINE` shrinks to `SignerConfig.driver`. The 0.37 upgrade note lists each value to set.

`@stackra/gen` writes a host override of a package configuration as `Base<X>$.safeExtend({...})` instead of
`.extend({...})`: zod refuses to overwrite a key of a refined object with `extend`, and a package schema now refines
its object to refuse dev-only values; `safeExtend` keeps the refusal.
