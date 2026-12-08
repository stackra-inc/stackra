---
"@stackra/runway": minor
"@stackra/gen": minor
"@stackra/scheduler": minor
"@stackra/queue": minor
"@stackra/locking": minor
"@stackra/events": patch
"@stackra/outbox": patch
"@stackra/app": minor
"@stackra/support": minor
---

Compose on one host is the first self-hosted target (loop 1 step 10, STA-3273).

`stackra runway compose build|render|secrets|smoke|up|down` builds the app image and runs one environment of it on a
Docker host. Each environment has its own folder, `.stackra/deploy/compose/<env>/`, and its own Compose project.

- `build` makes the image from the build folder, `.stackra/build/app/`:
  - It runs a frozen `pnpm install` of the locked production packages, in a run with no Docker socket and as the
    invoking user. The package store stays in the container, never in the image.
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
integration test that uses the Postgres queue store, not yet on Compose with a gen-built app.

`@stackra/queue` exports `startInProcessQueueWorker`: under `STACKRA_QUEUE_WORKER=in-process`, which the Compose file
sets when the group has a database, it works each queue in every replica, so stored jobs run on a host with no worker
deployment. Gen's `queues.ts` starts it. The node entries of `@stackra/queue` and `@stackra/locking` now export their
migrations (`CreateJobsMigration`, `AddJobFairnessMigration`, `ContractQueueTenancyMigration`,
`CreateLockTokensMigration`).

`@stackra/gen/node` exports the experimental `experimentalExportBuildFolder`, which writes the build folder:

- the runtime folder's engine app, without links;
- a lockfile subset of the workspace's, covering every transitive production package, checked against every member's
  `package.json`, with the workspace's overrides and patches;
- the build facts (`stackra-build.json`);
- a migrator that keeps `stackra db migrate`'s `schema_migrations` bookkeeping and applies the packages' migrations
  with the app's own, each under its timeout header;
- the local tarball packages of an app made from packed tarballs, with the lockfile pointing at the copies.

A run of a real two-service app on Compose fixed the rest of the path: gen binds the outbox's ports, `SchedulerService`
and its stores; a consumed event mirror may share its producer's wire name in one process; each member keeps its own
broker topic under a shared name; the roles SQL makes the packages' system-access role for the migration role; and the
migrator gives the app role the migration role's rights. `SchedulerService` takes its tick lock from
`@stackra/locking`, so a service that declares `@stackra/scheduler` now declares `@stackra/locking` too: `stackra gen`
names it when it is missing (`generated_dependency_missing`), and `stackra new` adds it to a tenancy service.

Each service member now runs in its own process: `compose build` builds one image per member (the engine's
`--services` selection), and the Compose file runs each as `app-<member>` with `STACKRA_HOSTED_SERVICES` (only that
member boots: `@stackra/app` exports `isHostedService`, and `createApp` answers a placeholder for an unhosted member)
and `STACKRA_QUEUE_NAMESPACE` (`@stackra/queue`'s Postgres driver keeps each member's queue names apart). The CronJob
name helpers moved to `@stackra/support`, so `@stackra/scheduler` no longer brings gen into an image, and the build
folder's lockfile leaves out unreached optional peers that are test or build tools (vitest, vite, type packages),
keeps every other one (a lazily imported runtime driver), reports what it left out, and refuses when the runtime code
imports one it would leave out.

Members are named by member key everywhere Runway sets something per member; the engine service name (which a member
may adopt) only selects its build and keys service discovery. The hosted list fails closed: gen writes the member keys
each image bundles into its server entry (`createApp`'s `bundle`), each image bakes in its member, and `@stackra/app`'s
`checkHostedServices` refuses to start on a name the image does not bundle, or on an unset list on a self-hosted image
of several members. An app of several members always runs one image per member: `--image <member>=<image>,…`,
`pin.json` and `deploys.jsonl` keep every member's image, and `up --rollback previous|<at>` brings all of them back
together. The engine image is pulled by the digest its push left. `up` refuses Postgres below 16.

The migration role no longer has `CREATEROLE` or `ADMIN` on the system-access role: the roles one-off makes that role
(`NOLOGIN`, no password) and grants it with `SET` only, refuses any other holder, and gen's engine copy of each package
migration needs nothing more. An integration test runs the roles file and the migrator on Postgres and checks every
right. The migrator refuses an unrun file at or below the applied version and moves bare queued jobs into their
member's namespace. `@stackra/queue` adds `queue.0004_add_namespaced_reservation`: a reservation or dead-letter claim
with no queue named keeps to its namespace. `@stackra/scheduler`'s tick lock is per member
(`STACKRA_SCHEDULER_NAMESPACE`). The in-process queue worker pauses when its work returns with no error.

The export refuses two services that declare one route (members built together share a host app), finds a
subscription's topic through its own file and import, and follows npm aliases. Gen no longer puts model factories in
the server wiring, which kept a production image from starting.

The runtime folder's `tsconfig.json` now maps the engine's `~encore/*` folder, so an image whose service reads its
auth data can start.
