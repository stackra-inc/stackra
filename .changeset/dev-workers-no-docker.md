---
"@stackra/cli": minor
"@stackra/runway": minor
---

`stackra dev` runs a service on local workerd with no Docker when the dev environment sends services to Cloudflare
Workers (`environments.dev.destinations.services: cloudflare-workers`, which `stackra create --target workers` now
writes with the Workers driver preset). It exports the dev Workers build, uses the Postgres `DATABASE_URL` names or
starts PGlite (`@electric-sql/pglite-socket`), migrates it, serves through `wrangler dev` with local queues, Durable
Objects, KV and R2, fires the Cron Triggers every minute and reloads on edits. Runway adds `DevServiceRuntime`,
`devServiceRuntimeOf`, `WORKER_DEV_SETTINGS` and `renderWorkerDevConfig`. A dev environment without the line keeps
the self-hosted engine and its Docker dev compose (STA-3294).
