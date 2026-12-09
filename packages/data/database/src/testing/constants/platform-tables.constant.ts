/**
 * Stackra file contract:
 * Purpose: `PLATFORM_TABLES`, the framework's tables that hold no owner column by design, each with the reason its
 *          migration gives; `assertRowSecurity` accepts them beside the caller's own `platform` entries, and reports
 *          every other table without the owner column.
 * Boundary: data only, keyed by the schema-qualified table. A row is added only with the migration that states why
 *           the table is not tenant data, never to quiet the audit; a table that holds tenant rows takes the owner
 *           column instead.
 * Runtime: node
 * Governing contract: ADR 0347 (decision 5: the catalogue audit); ADR 0210 (2026-10-24 amendment: global by design);
 *                     ADR 0239 (2026-11-07 amendment: group (c) dispositions, item 2: the scope tree); ADR 0541
 *                     (decision 2: tenancy's directory and placement tables);
 *                     `.agents/rules/tenancy.md` (point 7).
 */

/** Platform table to the reason it holds no owner column. */
export const PLATFORM_TABLES: ReadonlyMap<string, string> = new Map([
  [
    "public.schema_migrations",
    "the migration runner's version row (golang-migrate's shape), written outside any tenant",
  ],
  ["public.schema_migrations_history", "the migration runner's ledger of applied files"],
  [
    "public.schema_migrations_releases",
    "the migration runner's ledger of releases whose run finished, read by contract steps' release gates",
  ],
  [
    "database.idempotency_keys",
    "database.0002: claimed before the call's scope session opens; each key is already scoped",
  ],
  [
    "database.rate_limit_buckets",
    "database.0002: claimed before the call's scope session opens; each key is already scoped",
  ],
  [
    "cache.entries",
    "database.0005: a key carries its CacheNamespace prefix; written outside the caller's transaction",
  ],
  [
    "cache.set_members",
    "database.0005: a key carries its CacheNamespace prefix; written outside the caller's transaction",
  ],
  ["locking.lock_tokens", "locking.0001: a lock key is not tenant data"],
  // ADR 0239 amendment, group (c) (#693): no row of these can ever be tied to a tenant.
  [
    "outbox.inbox",
    "outbox.0002: received event ids only; an id names no record and holds no customer data",
  ],
  [
    "outbox.change_cursors",
    "outbox.0004: one row per change consumer class, its position in the global change log",
  ],
  ["queue.job_batches", "queue.0002: batch counters only (total, done, failed), keyed by batch id"],
  [
    "scheduler.watermarks",
    "scheduler.0001: tick bookkeeping, the last tick per cron or schedule key",
  ],
  [
    "workflow.service_ack_sets",
    "workflow.0005: service names expected and acked per subject, no tenant payload",
  ],
  [
    "rules.condition_fields",
    "rules.0003: the registry of fields a condition may test, published by services (Model.global)",
  ],
  [
    "database.seed_records",
    "database.0003: the ledger of product defaults; a tenant's own values are never written here",
  ],
  [
    "database.backfill_runs",
    "database.0009: one row per backfill key, a platform job's progress over every tenant's rows",
  ],
  [
    "scope.scope_nodes",
    "scope.0001: the scope tree, read outside its package only through the scope-tree port by the allowed readers (ADR 0239 amendment, item 2)",
  ],
  // ADR 0541 decision 2: tenancy's postgres stores keep one row per tenant scope node, so, like the scope tree above,
  // these tables carry the node's `scope_id` and `scope_path` instead of a `tenant_id`, and their policy matches
  // `scope_path` at or below the session's `app.scope_paths` (`match: "ancestor"`), fail-closed with no granted path.
  [
    "tenancy.tenants",
    "tenancy.0004: the tenant directory, one row per tenant scope node, under row-level security on scope_path (ADR 0541 decision 2)",
  ],
  [
    "tenancy.placed_tenants",
    "tenancy.0008: each tenant's fixed region and cell, one row per tenant scope node, under row-level security on scope_path (ADR 0541 decision 2)",
  ],
]);
