# @figentra/service-health

The reference health service: two probe routes any deploy check, load balancer or orchestrator can call, and the way a
Stackra service says "I am up" and "I can serve". Plain TypeScript, no Encore file here (ADR 0124): `stackra gen`
writes the Encore app into `.stackra/`, and nobody writes `main.ts`. See [`services/`](../README.md) for the rules.

| Route          | Question               | Answers                                                                                         |
| -------------- | ---------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /healthz` | Is the process up?     | `200 {"status":"up"}`; `503 {"status":"draining"}` once a drain starts. Calls no dependency.   |
| `GET /readyz`  | Can the service serve? | `200 {"status":"ready"}` when no check is `down`, else `503 {"status":"not_ready"}`.            |

This service writes no route for either. `stackra gen` writes both probe routes into every app (ADR 0091, amendment of
2026-12-05), and they answer through the runtime's `ServerApp.probe`: public, never cached (`Cache-Control: no-store`)
and outside the request guards, so a draining app still answers `503`. A route of a service on `/healthz` or `/readyz`
is refused at `stackra gen` (`probe_path_taken`). What this service adds is two readiness checks, the way any service
adds one (amendment of 2026-12-07).

## What `/readyz` checks

`/readyz` runs every bound `HealthIndicator`, each capped at three seconds (`HEALTH_TIMEOUT_MS`): one that throws or does
not answer in time is `down`; `degraded` still serves. A round runs single-flight and is reused for two seconds
(`READINESS_CACHE_MS`), so a caller looping the route cannot multiply load on the database. The body is bare: the
names of the down checks go to the error reporter (`NotReadyError`), never to the caller, and no check's detail (no
host, no error text) leaves the process.

| Check        | From                                               | `up` when                                                                                                       |
| ------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `database`   | `@stackra/database` (gen binds it)                 | `select 1` answers in time (and, with `health.rowSecurity`, the role cannot bypass row-level security).         |
| `queue`      | `@stackra/queue` (gen binds it)                    | the queue driver answers.                                                                                       |
| `migrations` | `MigrationsHealthIndicatorDriver` (this service)   | `schema_migrations` holds one clean version and every table this build's models need exists.                    |
| `pipeline`   | `PipelineHealthIndicatorDriver` (this service)     | `health.ping.check`, a query only the platform actor may call, runs through the real actions pipeline and `up`. |

A service of your own adds a readiness check the same way: a `Driver(HealthIndicator)` in its module's `drivers/`
folder, with a `name` and a `check()` that reports a failure as `down` and never throws. Gen binds every such driver of a
service as a contribution (`MULTI_BOUND_PORTS`), so `/readyz` runs it beside the packages' checks with no wiring.

## Layout

```text
stackra.config.ts                                     defineService({ area: ApiArea.Public })
src/modules/health/
  drivers/migrations-health-indicator.driver.ts       the migrations check
  drivers/pipeline-health-indicator.driver.ts         the pipeline check
  queries/ping.query.ts                               health.ping.check@1: system actor only, no endpoint, no tool
  access/ping.permissions.ts                          health.ping.read (L0)
```

## Commands

| Command                    | Does                                                                           |
| -------------------------- | ------------------------------------------------------------------------------ |
| `stackra gen`              | Writes the wiring, entries and the generated app into `.stackra/`             |
| `stackra gen --manifests`  | Writes only `stackra.manifest.json` (CI fails a committed one that differs)    |
| `stackra test`             | The unit tests                                                                 |
| `stackra test --tier int`  | Integration tests on a real Postgres (Docker): the migrations check against the real runner's ledger, and `GET /readyz` end to end through the runtime's probe, 200 then a bare 503 with nothing of a check's detail |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` | The usual checks                                           |
