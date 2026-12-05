---
"@stackra/runway": minor
"@stackra/gen": minor
"@stackra/scheduler": minor
---

Compose on one host is the first self-hosted target (loop 1 step 10, STA-3273).

`stackra runway compose build|render|secrets|smoke|up|down` builds the app image and runs one environment of it on a
Docker host. Each environment has its own folder, `.stackra/deploy/compose/<env>/`, and its own Compose project.

- `build` makes the image from the build folder, `.stackra/build/app/`:
  - It runs a frozen `pnpm install` of the locked production packages, in a run with no Docker socket and as the
    invoking user.
  - It builds the engine image from a read-only copy and pushes it to a throwaway loopback registry, so no container
    holds the Docker socket. The engine is pinned by SHA-256, and its telemetry is off.
  - It builds the app image in several stages. The image runs as a non-root user and has a health check on
    `/healthz`.
- `render` writes `compose.yaml`, with every image pinned, and `roles.sql`. An `--image` given here or to `up` stays
  pinned until the next build.
- `secrets` writes `secrets.env` with mode 0600, from the operator's environment. It refuses a name Runway or the
  runtime uses itself.
- `smoke` boots the image with no network. Without its variables the image must refuse to start; with throwaway
  placeholders it must answer `/healthz`.
- `up` smokes the image, then starts the services in order:
  1. Postgres;
  2. a one-off that makes the least-privilege app and migration roles, with the passwords passed only through psql's
     environment;
  3. the event queue;
  4. a one-off migration, run as the migration role;
  5. `infra.app.replicas` app containers, published on 127.0.0.1, read-only and non-root.

  It refuses a Postgres major change on existing data, and records each run so an earlier image can be run again.

- `down` stops one environment's project only, and removes only its volumes and images.
- `render` refuses an app whose crons never start the in-process scheduler.

The pure planners are exported from `@stackra/runway`: `composeDeployOf`, `databaseRolesSqlOf`, `runtimeConfigOf`,
`secretsFileOf`, `composeSecretNamesOf` and the two Dockerfile writers.

`@stackra/scheduler` exports `startInProcessScheduler`, the cron timer of an always-on self-hosted target. It starts
only under `STACKRA_SCHEDULER=in-process`. Each minute it ticks `SchedulerService`, whose lock and fire records let
one replica through. `TickOptions.crons` now also takes a list of keys, and gen's `cron.ts` starts the timer with the
member's own keys, so two members in one image never push each other's crons. It is proven on Postgres by an
integration test, not yet on Compose with a gen-built app.

`@stackra/gen/node` exports the experimental `experimentalExportBuildFolder`, which writes the build folder:

- the runtime folder's engine app, without links;
- a lockfile subset of the workspace's, covering every transitive production package, checked against every member's
  `package.json`, with the workspace's overrides and patches;
- the build facts (`stackra-build.json`);
- a migrator that keeps `stackra db migrate`'s `schema_migrations` bookkeeping.

The runtime folder's `tsconfig.json` now maps the engine's `~encore/*` folder, so an image whose service reads its
auth data can start.
