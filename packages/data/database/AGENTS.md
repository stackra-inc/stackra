<!-- Purpose: agent guide of @stackra/database: where code goes, entries, the package rules (migrations and column changes, scope columns, raw SQL, sequences, projections). Boundary: packages/data/database only. Runtime: none (Markdown). Governing contract: ADR 0097; ADR 0159; ADR 0160; ADR 0294; ADR 0305; STA-918; STA-1406. -->

# AGENTS — @stackra/database

The MikroORM layer on Postgres. Member at `packages/data/database` (`tier:lib`), in the programming model v3.1 shape
(ADR 0294, 0305). Entries `.`, `./contracts`, `./node` and `./testing`; the old `./orm` is folded into `.` (ADR 0127 2026-10-24 note).
`src/node/` holds the two drivers (the `./node` entry) and this package's migrations, found by path and exported from no entry.

## Where code goes

| You are writing…                                                     | It goes in…                                                                   |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| A kind base (`CrudService`, `Migration`, `Macro`, `Backfill`, …)     | `src/core/bases/<name>.base.ts`                                               |
| The `Factory` base and the other test helpers                        | `src/testing/{bases,constants,types}/`, `use-postgres.ts`                     |
| The `memory` driver of `Database` (PGlite, unit tier only)           | `src/testing/drivers/memory-database.driver.ts`                               |
| A port (`Database`, which carries `Database.current()`)              | `src/core/ports/<name>.port.ts`                                               |
| A port or type with no core dependency (`VisibilityFilter`, `Where`) | `src/contracts/{ports,types}/`                                                |
| A driver (Postgres, unit of work)                                    | `src/node/drivers/<name>.driver.ts`                                           |
| The migration compiler's recorders (internal)                        | `src/core/records/<name>.record.ts`                                           |
| The ORM naming strategy                                              | `src/core/orm/<name>.naming-strategy.ts`                                      |
| A value class (`ColumnRef`, `MetricsReader`)                         | `src/core/values/<name>.value.ts`                                             |
| An enum, a function, a constant, a type, a refusal                   | `src/core/{enums,functions,constants,types,errors}/`                          |
| A migration of this package's own tables                             | `src/node/database/migrations/<NNNN>-<stem>.migration.ts` (schema `database`; 0005 makes `cache`, for @stackra/cache) |
| A test                                                               | `__tests__/<name>.<kind>.test.ts` beside it; Docker tests take `.int`         |

## Entries and barrels

- `src/core/index.ts`, `src/contracts/index.ts`, `src/node/index.ts` and `src/testing/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339);
  add every new public file to the barrel and to the export list in its `__tests__/index.test.ts`.

## This package

- The only package that imports `@mikro-orm/*` (ADR 0097). Re-export what consumers need (`EntitySchema`,
  `OptionalProps`, `UniqueViolation`) instead of letting them import the ORM.
- A detached call (`ctx.detach()`) reaches this package only through `DETACHED_RUNS` (@stackra/actions/contracts,
  registered by `connectDetachedRuns` when a driver connects) and `Database.detached()`. A driver's `runDetached`
  starts the work on a fresh fork, because MikroORM keeps a committed transaction in the context of a continuation
  started inside it; each instance keeps its own step store. `CrudService.step` wraps an operation only outside a
  transaction; never make it refuse (a strict refusal is a later contract step).
- `Blueprint` is an interface so macros merge into it; never `implements Blueprint` on a class (a consumer's merged
  macros would break the typecheck of this package's source).
- No scope levels here: levels are deployment data (ADR 0327 d2). Scope hooks take the contracts `ScopeRef` (an id
  and an `ltree` path); `withScope` writes `app.scope_id`, `app.scope_path` and `app.scope_paths`, and
  `rowLevelSecurity(column, { setting, match })` generates the policy that reads one of them. Isolation stays in the
  database: never add an application WHERE filter for isolation (ADR 0327 d9, `.agents/rules/tenancy.md`).
- Record visibility is the one application filter, and it only narrows inside isolation (ADR 0333 d4–d5): every read
  of `CrudService`, `GraphQuery` and `MetricsReader` takes its filter from the internal `visibleFilter`, which ANDs
  the bound `VisibilityFilter` driver's conditions. A new read path calls it too; never let it widen, bypass or carry
  scope isolation, and never decide visibility here (the model's facet and iam's evaluation do).
- Metrics (`MetricsReader`, reporting gap 10): bucket a series on the local calendar (`date_trunc(grain, at at time
zone tz)`) and match it with `metricBuckets`, which steps the wall clock; never bucket by elapsed milliseconds, which
  breaks on a daylight-saving day. The grain and time zone are parameters; field paths go through `columnOf`.
- Trees (`HasTree`, mo16): `TreeSubscriber` and `CrudService.move` are the only writers of `treePath`, and `move` is
  the only way to change `parentId` on an existing row (it rewrites the subtree through the private `rewritePrefix`,
  shared with `repath`). A new write path that could set `parentId` refuses it, as `refuseSystemFields` does.
- Metadata (`HasMetadata`, mo18): `checkMetadata` is the one bound check (string values, 16 KB of UTF-8 JSON), run
  by `MetadataSubscriber` and by `CrudService.refuseSystemFields`, which every write passes. A new native write path
  that can set `metadata` calls it too.
- Time series (`TimeSeries`, cdc7): rollups are plain `ts_<key>_<grain>` tables, never materialized views (row-level
  security must apply), rebuilt only inside the run's window by `rollUpTimeSeries`, in the caller's scope. The job
  (`RollUpTimeSeriesAction` of @stackra/data-maintenance, over `rollUpAllTimeSeries`) is per scope; never make it a
  platform run, which the source's forced row-level security would show no rows.
- A table count (`tableCount`, ADR 0307 r12) reads through the same filter as its page and calls the builder's
  `applyFilters()` so hidden rows stay hidden. Keep `Count.Estimated` bounded: the exact part stops at
  `BULK_LIMITS.countCap` plus one row, and past it only `explain` (never `explain analyze`) runs. Never estimate from
  `pg_class.reltuples`: it counts every scope's rows, not the caller's.
- Sequences (ADR 0342): `SequenceService` is the only writer of `database.sequence_counters`, `sequence_blocks` and
  `sequence_voids`. Every change to a series locks its counter row first (a block row is locked before the counter in
  `release`, and nothing that holds a counter lock waits on a held block), so keep that order. `next` and `claim` run
  only inside the caller's transaction. A module never writes its own counter table; a series the primitive cannot
  express extends it here, with an ADR. No Postgres `SEQUENCE` for a document number.
- Read models (ADR 0163 d1, ADR 0294 d16): `Projection` is the only writer of `database.projection_rows`. A write
  locks the record's current version, skips one as old as it, closes it and inserts the next; never update a stored
  version in place, so `asOf` reads stay true. Which events feed a projection is its listeners', never an option.
- Legal holds (ADR 0134, 2026-10-24 amendment): every disposal path asks the connected `HoldRegistry` through
  `disposableIds`: `HoldSubscriber` for unit-of-work deletes, `CrudService.purge` for bulk deletes, and retention jobs
  directly. A new bulk delete path calls it too; never decide or lift a hold here (the compliance service does).
  Subject links come only from `registerHoldLinks` and travel as `HoldLinks`; an edit a hold freezes asks with
  `Disposal.Edit`; `ServiceHoldRegistryDriver` reaches the holds service only through `HoldChannel` (STA-1241).
- The yearly period's time zone is the series owner's setting, through the connected `SequenceTimeZone` (ADR 0394);
  never add a time zone constant or read a setting here.
- The Postgres action stores (`database.idempotency_keys`, `database.rate_limit_buckets`), the seed ledger
  (`database.seed_records`) and the backfill ledger (`database.backfill_runs`, written only by `runBackfill`) are this
  package's own tables, written only by their drivers and the seed runner (ADR 0396).
  No row-level security on them: an action-store key is already scoped, and product defaults are not tenant-owned.
  The `postgres` cache driver's `cache.entries` and `cache.set_members` (migration 0005, hosted for @stackra/cache)
  are platform tables too: each key carries its `CacheNamespace` prefix and the driver runs outside any transaction.
- The migration runner (`migrate`, `rollback`) is the only writer of `schema_migrations` and
  `schema_migrations_history`. Keep `schema_migrations` in golang-migrate's `(version, dirty)` shape (Encore reads it);
  anything more goes in the history table. Every run holds the runner's advisory lock for its whole session.
- Developer inspections (`describeSchema`, `queryInScope`, `migrationStatus`, STA-2906) read only: every one runs in
  `openInspectionSession`'s READ ONLY transaction, always rolled back, and only where `inspectionTarget` allows (local
  dev and the testbed). `queryInScope` sets the tenant with `set_config(…, true)` and refuses a role that can bypass
  row-level security; never add an option that skips the tenant, turns row-level security off or writes.
- Entity cache (data-layer gap ca5): `entityCacheOf` decides every cached read and `EntityResultCacheAdapter` is the
  only store (MikroORM's result cache over the bound `Cache`, in the shared namespace through `SHARED_CACHE_CONTEXT`).
  Only a `{ id }` read with no option, no visibility condition and no transaction is cached, keyed by
  `CacheKey.of(Model, id, scopeId, scopeNodeId)` so `CacheKey.of(Model, id)` covers every scope's entry; a new cached
  read keeps all four conditions. `CacheInvalidationService` stays a `ChangeConsumer` by shape: never import
  @stackra/outbox (it depends on this package). A cache failure never fails a read.
- Stamps (ADR 0133 d7): `StampSubscriber` and `stampFields` are the only writers of `createdBy`/`updatedBy`, and the
  actor is the running call's, never input. A new native update path (`nativeUpdate`, a query-builder update) spreads
  `stampFields(model, "update")` into its data, as `increment` and `repath` do, and goes through `CrudService`'s
  private `watched` (or `report` when its ids are known) so the connected `NativeWriteWatcher` sees its rows
  (data-layer gap mo10). Never call the watcher for a model it does not `watches`.
- Retention (ADR 0134 d3, ADR 0189 d4): `pruneRecords` is the one retention path; a hard delete always goes through
  `disposableIds(..., Disposal.Retention)` in chunks. Never purge expired rows in one unchecked statement.
- Delete policies (ADR 0134 d4): `deleteFilters` registers the `deleted` and `archived` filters in both drivers'
  `connect` (keep them the same); `CrudService.delete` picks the policy from the model's traits. A new bulk read that
  must see kept rows turns the filter off by name (`filters: { deleted: false }`), never by dropping all filters.
- Partitions: `maintainPartitions` is the only code that creates, detaches or drops a partition, and it asks the
  `HoldRegistry` before dropping one. Never drop `<table>_default`, and never convert an existing table in a migration.
- Jobs: declare no action here. The partition, retention and time series rollup jobs live in
  @stackra/data-maintenance, which holds their system-held permissions and calls `maintainAllPartitions`,
  `pruneAllRecords` and `rollUpAllTimeSeries`; database never depends on it (ADR 0462 decision 1). Keep those three
  functions exported from `.`.
- Transactions (stackra-279): both drivers' `transaction` is `runTransaction` (keep it that way); `isolation`,
  `readOnly` and `retry` are refused inside a running transaction without `requiresNew`, never silently dropped. A
  retry reruns the whole work for `40001`/`40P01` only (`TRANSACTION_RETRY`); never retry a savepoint, and never add a
  retry loop around a single statement. A row lock's mode comes from `LockOptions` (`shared`, `nowait`, `skipLocked`);
  a queue claims rows with `lock(where, { skipLocked: true })`, not raw `SKIP LOCKED`.
- Bulk verbs (stackra-280): `insertMany` and `upsert` write through one flush so the subscribers stamp, seal and
  record; `updateWhere` goes through `watched` with `stampFields` (and the `version` step), and falls back to the unit
  of work when it sets an encrypted field. Never add a bulk path that skips one of the three; never `em.upsert` or
  `em.insertMany` (no flush events fire). `each`/`chunk` walk by keyset, never by offset; `page` is the only offset read.
- System fields (stackra-287): every `CrudService` write that takes data runs `refuseSystemFields` against
  `systemFieldsOf(model)`; never read a second list, and never let a new write verb skip it. `ValidateOnFlushSubscriber`
  encodes (never decodes) the entity through `schemaOf(model)`, and only for `ValidateOnFlush` models.
- Database errors become refusals only at the action boundary (`DatabaseUnitOfWorkDriver` through
  `translateDbError`); `CrudService` leaves them as the driver raised them, because callers catch `UniqueViolation`.
  A refusal carries the constraint name, never a row value.
- Collations: `schema.createCollation(name, locale)` creates an ICU collation in the module schema and
  `.collate(name)` names it on a text column; the locale is the migration's literal, never chosen in this package.
- `t.scopeId()` and `t.scopePath()` are the only scope columns built in; tenancy's `belongsToTenant` and any other
  isolation macro live in their owning package.
- Migration rules the compiler enforces (explicit nullability and comments, expand-only adds, online indexes, approved
  extensions, stated raw inverses) change only with ADR 0159 or 0160. A constraint added to an existing table is `NOT
VALID` plus its own `VALIDATE CONSTRAINT` step (`ColumnRecord.validateSql`); never inline it there.
- Column changes (`t.change(column)`, `ColumnChangeRecord`): existing tables only, every value a literal, a type change
  states its `from` so the inverse needs no database read. Never read the live schema to fill a change in.
- Drops and renames (STA-1406) are expand and contract steps, never raw `schema.sql`. A contract step (`t.dropColumn`,
  `t.finishRenameColumn`, `schema.finishRename`, `schema.drop`) states `{ after }`, the migration of the earlier release
  that made it safe; it compiles to `releaseGateSql` first in its transaction and becomes one of the migration's `after`
  edges. The gate reads `schema_migrations_history` (its `release_id`), `MIGRATE_FROM_VERSION_SETTING` and
  `MIGRATE_RELEASE_SETTING`, which only `migrate` sets, and only outside `ROLLBACK_ENVIRONMENTS`; keep them in step. It
  compares releases, never runs, and fails closed when a run names none: a retried deploy is the same release.
  `migrate` refuses a forward-only run naming no release, before any change, only while a pending file holds a contract
  step on a database with applied files (plain additive files apply as before, `release_id` null); the refusal names
  `--release` and `STACKRA_RELEASE`. The gate never trusts who applied `after` (null included): it needs the run of
  another release that finished last (`schema_migrations_releases`, written by `migrate` only after every pending file
  applied, with the last file version the release holds and `finished_at`) to hold `after` and to have finished after
  it was applied, so a failed run's release never counts as serving and a rollback to an older release holds the step
  again; `migrate` refuses, before any change, a contract step whose `after` is pending in the same
  run, reading the gate's `CONTRACT_AFTER_MARKER` line (`contractAfterIds`). Keep the marker the gate's second line. A
  rename's expand (`t.renameColumn`, `schema.rename`) leaves the old name working (the `trg_` sync trigger, the
  `security_invoker` view); never drop either outside its finish step. A renamed column's new name has no default,
  generation or NOT NULL (`BlueprintRecord` refuses them): a filled `to` hides the rows the copy has not reached. A drop or relaxing step carries a squawk ignore with its reason (lint lines never change a checksum).
- `t.check` is `NOT VALID` plus its own validation step on an existing table; `t.exclude` goes on a new table only
  (Postgres has no online exclusion constraint). Names: `ck_`, `ex_`, `trg_` through `constraintName`.
- `Backfill` is the data kind a contract step waits for (ADR 0159 d3): batches by its keyset column, the cursor moved in
  the batch's transaction, the ledger `database.backfill_runs` (migration 0009, a platform table in `PLATFORM_TABLES`). `Backfill` composes
  the batch statements once, from the declaration's `pending`/`set` fragments (no `;`, `?` or `$$`) and quoted names;
  `runBackfill` binds every value it handles (key, cursor, keys, batch size, error code) to a `?` placeholder of the
  session's `query(sql, params)`, never into SQL text (ADR 0160), and records an error's SQLSTATE, never its message. A
  migration's data gate is `schema.requireBackfill`, which reads rows, never the ledger, so a fresh database passes.
  The gate and each batch run with `row_security` off so a role that row security would filter fails (42501) instead
  of seeing no rows; never count or walk a table's rows under a policy where an empty result lets a drop through.
- Raw SQL only through `sql` and the `$raw` filter, or in a subclass method with a `// raw-sql:` reason (ADR 0160).
- A filter operator MikroORM has no typed form for (jsonb contains or path, `ltree` ancestor or descendant) is a
  function returning a parameterised fragment for `$raw` (`jsonContains`, `jsonPath`, `ancestorOf`, `descendantOf`);
  never widen `Where` with a custom `$` key, and never use one for isolation.
- A table read's filter values pass through `filterCondition` only: the closed `TableFilter` vocabulary (value, list,
  range, dateRange, comparison, contains, isNull). Never pass a caller's object to the ORM as a condition; add an
  operator there instead. A sort takes three keys at most, the primary key always last.
- A counter is `increment(where, field, by)` (one `col = col + ?` statement), never read-modify-write; a single-flight
  step (token refresh) is `lock(where)` inside a transaction, then a re-check of what it reads (STA-1239).
- Replica reads go only through `Database.onReplica`, which replays the running `app.*` settings in a read-only replica
  transaction; MikroORM's `preferReadReplicas` stays off, because a read outside that transaction carries no scope.
- `DatabaseReplicaReadsDriver` keeps the read-your-writes window in instance memory (writer keys only, swept once
  1000 are held); a `lastWriteAt` may only keep reads on the primary, never move them off it.
- The lag guard measures the same replica connection the read then uses (never one replica for the reading and another
  for the read) and a replica that is not fresh sends the read to the primary, never to an error. A reading errs early
  (`measuredAt` is taken before the probe), so a replica is never judged fresher than it was (STA-1464).
- Faker, Testcontainers (`@testcontainers/postgresql`, `testcontainers`), `@electric-sql/pglite`,
  `@electric-sql/pglite-pgvector` and `@mikro-orm/pglite` are imported by `./testing` only.
- `usePostgres()` defaults to the image `POSTGRES_TEST_IMAGE` describes (stackra-284); when an extension joins
  `Extension`, add it to that Dockerfile (and the tag) and to the memory driver's extension list in the same change.
  Keep `@electric-sql/pglite-pgvector` at the release whose peer is the catalog's PGlite.
- Every connection this package opens (the Postgres and memory drivers) uses `observedLogger`, so statements are counted
  for `QueryBudget` and `strictLoading` and reach the observers. Never log or hand on a raw statement or its params:
  only `statementShape`'s output. An observer must not throw; the logger drops what it throws.
- `GraphQuery` loads related rows batched (`Link.loadMany`, one `populate`), never one read per row.
- The unit tier's database is `MemoryDatabaseDriver` (PGlite, ADR 0266 memory first), connected by
  `DATABASE_TESTING_PLUGIN` on every compile unless another database is connected; keep its `transaction`, `withScope`
  and `em` the same as `PostgresDatabaseDriver`'s when either changes.
- `DatabaseHealthIndicatorDriver` is the `HealthIndicator` driver: it runs `select 1`, bounded by `health.timeout`; `health.critical: false` reports `degraded` instead of `down`. It reports the error's name, never its message.
- An `AppendOnly` model is never changed: every `CrudService` write that changes or soft-removes rows refuses it, and
  `AppendOnlySubscriber` refuses the flush; only `purge`/`forceDelete` (retention, erasure) remove rows. Its table's
  migration calls `t.appendOnly()` (gen's `append_only_not_revoked`). Do not grant `UPDATE` back.
- The pool comes from `DatabaseConfig.pool` (and `DATABASE_POOL_MAX` over its `max`, ADR 0473); never hard-code a
  pool size in a driver. A tool that holds session state (a session `SET`, a session advisory lock) connects with
  `directDatabaseUrl()`, never the pooled `DATABASE_URL`, since a transaction-mode proxy cannot keep it.
- Every transaction that takes a connection of its own (top-level or `requiresNew`) goes through `holdConnection`, so
  the pool's `ConnectionGate` admits it by depth (STA-1716). A new path that opens one with `em.transactional` outside
  `runTransaction` calls it too; never open a second connection from inside a transaction without it.
- `assertRowSecurity` (`./testing`, stackra-258) is owner-agnostic: it takes the column, setting, role and probe
  values and names no tenant; `@stackra/tenancy/testing` supplies the tenant form. Its probe always rolls back.
  It audits every table, not a list: a table without the owner column must be named by `PLATFORM_TABLES` or the
  caller's `platform` with a reason; an unlisted one is a gap like every other finding (only the audit's own tests
  pass `strict: false` to read it back as a warning). Add a `PLATFORM_TABLES` row only with the migration that says why the
  table is not tenant data, never to quiet the audit (ADR 0347 d5). A table of tenants themselves under the ancestor
  `scope_path` policy is a `SCOPE_PATH_TABLES` row instead, which the audit holds to that policy and probes (ADR 0541,
  2026-12-09 amendment); a tenant-owned table never goes there.
- `ConnectionResolver` (stackra-310) names a scope's connection set and takes a `ScopeRef`; it never names a tenant
  (`@stackra/tenancy` maps a tenant's placement to it). Placement is data: never pick a connection by a hard-coded
  scope, and never open a second pool outside the routing driver (stackra-322). `DatabaseConfig.region` is runway
  data, never a constant.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only. Imports leaving a folder use the `#core/*`, `#node/*` and
  `#testing/*` aliases; `src/core/` never imports `#node/*` (only tests do).
- No `enum`, no `#private` fields, no parameter properties (`erasableSyntaxOnly`), no `*.stories.*`.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## Tasks

`build`, `typecheck`, `lint`, `test`, `test:coverage`, `test:int`, `format`, `format:check`, `clean` (package scripts).
`test:int` runs the `.int.test.ts` files through `vitest.int.config.ts` (`intTier`) and needs Docker (STA-1570).

## PII

| Data           | Where                             | Handling                                                                                               |
| -------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------ |
| None           | —                                 | The connection string is a secret the runtime hands to `connect`; it is never logged.                  |
| Device ids     | `database.sequence_blocks.holder` | Pseudonymous: a device's public id, never a person's. Kept with the block for the audit of the series. |
| Void reasons   | `database.sequence_voids.reason`  | Operator text for the audit; callers never put personal data in it.                                    |
| Projected rows | `database.projection_rows.data`   | Whatever the projection owner stores from the source's events; that owner declares and minimises it.   |
