---
"@stackra/database": minor
"@stackra/filesystem": minor
---

Postgres through Hyperdrive and the R2 disk for the Cloudflare Workers target (ADR 0542).

- `@stackra/database/worker`: `HyperdriveDatabaseDriver` (`database.driver: hyperdrive`) connects once per isolate with
  no socket and opens each invocation's own connections from the Hyperdrive binding (`hyperdriveInvocation`), at most
  `database.hyperdrive.connections` (new, default 4). Scope settings and the configured timeouts are set inside each
  transaction with `set_config(..., true)`, so nothing reaches the next transaction on a pooled connection. A
  `waitUntil` task wrapped in `hyperdriveInvocation` keeps the invocation's connections open until it ends.
- `assertDirectConnection` now guards `openMigrationSession`, `openSeedSession` and `migrate`: a Hyperdrive host
  (`database.hyperdrive.pooledHosts`) or a pooler option in the connection string is refused before anything connects.
  `DatabaseRunner` takes the configured pooled hosts and passes them to `migrate`, `rollback`, `status` and the seed
  sessions. A direct URL works as before.
- The idempotency and rate-limit stores, health indicator, query budget, replica reads, unit of work, query observer,
  primary connection resolver and hold registry drivers are marked as also running on the Workers target.
- `runDatabaseConformance` and `databaseConformanceSql` (`./testing`) run the shared `Database` suite.
- `@stackra/filesystem/worker`: `R2FileSystemDriver` (`filesystem.disk: r2`) streams reads and multipart writes, moves
  by copy then delete, and presigns SigV4 URLs with WebCrypto when `filesystem.r2.presign` is `s3`, reading the token
  from the secret store under `filesystem.r2.credentials` (new).
- `runFileSystemConformance` (`./testing`) runs the shared `FileSystem` suite; the `fs.content-type` case is new.
