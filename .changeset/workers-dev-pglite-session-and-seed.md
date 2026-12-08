---
"@stackra/app": patch
"@stackra/cli": patch
"@stackra/database": patch
"@stackra/gen": patch
"@stackra/runway": patch
---

A new Workers app's first signed-in call now answers under `stackra dev` on local workerd with the default PGlite
(STA-3793). Two gaps are closed:

- **No dev scope or owner.** `stackra dev` writes a dev run marker (`STACKRA_WORKER_DEV_RUN`) into the local
  `.dev.vars`. It names the dev database: `pglite`, `postgres` or `none`. `workerDevRun` of `@stackra/app/worker`
  answers only when three things hold: the marker, the local developer-machine platform and the `dev` environment.
  Only then does the generated Workers boot seed the dev owner the engine boot seeds in dev: the scope root, the dev
  scope or dev tenant and the owner snapshot, inside one `hyperdriveInvocation`. The engine boot and the Workers boot
  now share these lines (`devOwnerBootLines`). The module seeders run in Node instead: `stackra dev` runs
  `stackra db seed --profile minimal --env dev` over the direct URL after the migrations, because the seed list
  imports `./testing` entries that no Worker bundle may carry. Runway refuses the marker as a deployed var or secret
  (`WORKER_RESERVED_VARIABLES`), so a deployed Worker never seeds.
- **PGlite stalled the request.** PGlite serves one Postgres session. A `requiresNew` transaction inside a running one,
  such as the IAM policy snapshot store's, opened a second connection that waited on the first forever. With the
  marker set to `pglite`, the boot connects `HyperdriveDatabaseDriver` with the new `singleSession` option. That gives
  one connection per invocation. A nested `requiresNew` in `runTransaction` and `CrudService` then runs as a savepoint
  of the running transaction (`SHARED_SESSIONS`, `runInSharedSession`), and the caller's `app.*` settings are put back
  after it. Deployed databases keep their own `requiresNew` connection.
