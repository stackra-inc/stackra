# @stackra/access-log

Application-level access logs (ADR 0212 decision 5): the class facet `@AccessLogged({ classification, subjects })`
writes one record per call of a marked action, query or service to the `AccessLogSink` port, and each sink stores the
records as a SHA-256 hash chain, so a changed, removed or reordered record fails verification (ADR 0212 decision 3).
pgaudit covers direct database sessions; this package covers the application.

It also holds the write audit store (ADR 0465 decision 4): `PostgresAuditTrailDriver`, the `postgres` driver of the
`AuditTrail` port of `@stackra/actions`, keeps every audited action call in its own per-tenant hash chain, and
`AuditQuery` reads it. A host that runs a separate audit service (Figentra OS) keeps the `outbox` driver instead.

**Tier:** `tier:lib` (`packages/security/access-log`). Entries `.`, `./contracts`, `./node` and `./testing`. Depends on
`@stackra/actions`, `@stackra/config`, `@stackra/container`, `@stackra/contracts`, `@stackra/database`,
`@stackra/errors`, `@stackra/iam`, `@stackra/model`, `@stackra/tenancy` and `@stackra/validation`.

## Use

```ts
// an action: each `handle` call is logged against the principal the call is for
@AccessLogged({ classification: DataClassification.Pseudonymous })
export class CancelOrderAction extends Action({ key: "order.cancel", actors: [ActorKind.User] }) {}

// a service: each call is logged against the `customerId` of the records it handles
@AccessLogged({ classification: DataClassification.Pseudonymous, subjects: "customerId" })
export class OrderService extends CrudService<Order> {}

// a host's config override: same name, package class aliased
import { AccessLogConfig as BaseAccessLogConfig } from "@stackra/access-log";
export class AccessLogConfig extends BaseAccessLogConfig {
  override retentionDays = 730;
}

// a host table that stores a classification: the package's macro writes the column
schema.create("data_exports", (t: Blueprint) => {
  t.dataClassification("classification")
    .notNull()
    .comment("The classification of the exported data.");
});

// a host's own sink replaces the drivers, and chains with the package's function
@Replaces(AccessLogSink)
export class SiemAccessLogSinkDriver extends Driver(AccessLogSink) {}
```

`DataClassification` is `@stackra/contracts`'. The facet wraps the methods the class itself declares (`handle` on an
action, every declared method on a service), never inherited ones. A call that touched no subject writes no record. A
sink failure is logged as `access_log_write_failed` and never fails the call. A wrapped method called outside an action
or query call throws, because `RequestContext` has no actor to log.

## What is here

| Entry         | Symbol                                                                | Use                                                                 |
| ------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `.`           | `AccessLogged`                                                        | the class facet, made with `createDecorator`                        |
| `.`           | `AccessLogService`                                                    | builds each record; fails open, or closed for `failClosed`          |
| `.`           | `AccessLogConfig`, `AccessLogOptions`, `AccessLogConfig$`             | `sink`, `retentionDays`, `failClosed`, `auditRetentionDays`, export |
| `.`           | `MemoryAccessLogSinkDriver`                                           | one chain in memory, for tests and `sink: "memory"`                 |
| `.`           | `OutboxAccessLogSinkDriver`, `AccessRecorded`                         | `sink: "outbox"`: each record to the audit service as an event      |
| `.`           | `linkAccessRecord`, `findChainBreak`                                  | build the next link; find the first broken link of a run            |
| `.`           | `AccessLogWriteFailedError`, `ACCESS_LOG_WRITE_FAILED`                | the sink's refusal and the log event, one code                      |
| `./contracts` | `AccessLogSink`                                                       | the port                                                            |
| `./contracts` | `AccessRecord`, `AccessLink`, `AccessLoggedOptions`                   | types                                                               |
| `./node`      | `AccessLogModule`, `AccessLogExplorer`                                | the root module and the facet's Explorer                            |
| `./node`      | `PostgresAccessLogSinkDriver`, `AccessLogEntry`                       | the production sink and its tenant-owned, append-only table         |
| `./node`      | `DataClassificationMacro`                                             | `t.dataClassification(column)` for any host table                   |
| `./node`      | `PurgeAccessLogAction`, `PurgeAccessLogInput`, `PurgeAccessLogOutput` | the nightly retention job                                           |
| `./node`      | `AccessLogEntryPermissions`                                           | `purge` (L4, system): the permission the retention job runs under   |
| `.`           | `linkAuditEntry`, `findAuditChainBreak`, `AUDIT_WRITE_SKIPPED`        | the audit chain's link and verifier; the skipped-write log event    |
| `./contracts` | `AuditRecord`, `AuditLink`                                            | the stored write audit and its chain link                           |
| `./node`      | `PostgresAuditTrailDriver`, `AuditLogEntry`                           | the `AuditTrail` store and its tenant-owned, append-only table      |
| `./node`      | `AuditQuery`, `AuditQueryInput`, `AuditQueryOutput`                   | `access_log.audit_log_entry.search@1`: filter and page the audit    |
| `./node`      | `AuditLogEntryView`, `AuditLogEntryPermissions`                       | the page item; `read` (L1) and `export` (L2)                        |
| `./node`      | `ExportAuditAction`, `ExportAuditInput`, `ExportAuditOutput`          | `access_log.audit_log_entry.export@1`: the audit as NDJSON          |
| `./contracts` | `AuditExportSink`                                                     | the port the export pushes each NDJSON batch to                     |
| `./node`      | `HttpsAuditExportSinkDriver`                                          | `https`: a `fetch` POST to `exportUrl` (a SIEM collector)           |
| `.`           | `AuditExportFailedError`                                              | the export sink's retryable refusal                                 |
| `./testing`   | `AccessLogSinkFake`, `AccessLogEntryFactory`, `toHaveLoggedAccess`    | a failing-capable fake, rows, the matcher                           |

No symbol is exported from two entries. `src/{contracts,core,node,testing}/index.ts` are stand-in barrels until gen
writes the entry barrels (STA-339).

## The hash chain

Each record is a link: `sequence` (from 1, no gaps), `previousHash` (64 zeros for the first) and `hash`, the SHA-256 of
the previous hash, the sequence and the record as canonical JSON (keys sorted, so a jsonb round trip hashes the same).
`linkAccessRecord(record, head)` builds the next link and `findChainBreak(links)` returns the sequence of the first link
that does not match its content or does not follow the one before, or `undefined`. The first link given is the anchor,
so a chain whose oldest links the retention job purged still verifies from its oldest kept link.

In Postgres there is one chain per tenant: `access_log.access_log_entries` is tenant-owned (`BelongsToTenant` and
`t.belongsToTenant()` from `@stackra/tenancy`), the unique `(tenant_id, sequence)` index keeps it linear, and a trigger
refuses every UPDATE; migration 0003 also revokes `UPDATE` on both log tables from the service's role
(`t.appendOnly()`, STA-1413). The driver writes in a transaction of its own (a rolled-back read keeps its record) inside
`withTenant(record.actor, ...)`; a writer that loses the race to the head reads the new head and retries, up to five
times. A call in no tenant cannot be stored there and is reported as `access_log_write_failed`. Both Postgres drivers
read the head as `find({}, { orderBy: { sequence: "desc" }, limit: 1 })`: MikroORM refuses a `findOne` with an empty
where, so the earlier `findOne({})` failed every write on a real database (STA-1583).

### Keyed, delete-proof and verified (STA-3977)

- **Keyed.** With `STACKRA_AUDIT_CHAIN_KEY` set (runway declares it, `hmac-key`), every new link of both chains is
  HMAC-SHA-256 under that key, with the key id bound in and stored in `key_id`. Without the key nobody can rebuild a
  valid chain after an edit. Old plain links still verify; a plain link after a keyed one is a break. `preview`,
  `staging` and `production` refuse an empty key at boot. Rotate by moving the old value to
  `STACKRA_AUDIT_CHAIN_KEY_PREVIOUS` (comma-separated, newest first), which verifies and never signs.
  `findChainBreak(links, ring.byId)` and `findAuditChainBreak(links, ring.byId)` take the keys from
  `chainKeyRingOf(config.chainKey, config.previousChainKeys)`.
- **Delete-proof.** Migration 0006 adds triggers that refuse TRUNCATE always and DELETE unless a purge function is
  running, for every role, the owner included. It revokes UPDATE, DELETE and TRUNCATE from every role but the owner.
  Rows leave only through `access_log.purge_access_log_entries(cutoff)` (at least 90 days kept) and
  `access_log.purge_audit_log_entries(cutoff)` (at least 365), `SECURITY DEFINER` functions that still obey the
  tenant's row security. Connect the app as a login other than the owner (Runway's `app` login does).
- **Verified.** `VerifyAuditChainsAction` (`access_log.audit_log_entry.verify@1`, 04:15 UTC per tenant) reads both
  chains a thousand links at a time and checks each page after the last link of the one before. On a break it logs
  `audit_chain_broken` at error level and fails with `AuditChainBrokenError`, so the failed job alerts.

## The write audit

`PostgresAuditTrailDriver` stores each `AuditEntry` the action pipeline writes as one `AuditLogEntry` in
`access_log.audit_log_entries` (`aud_…` ids), flattened with absent fields as `null`, and chained per tenant exactly
like the access records (`linkAuditEntry`, `findAuditChainBreak`, the same canonical hash), in a chain of its own. It
writes inside `withTenant(call.actor, ...)`, a savepoint of the caller's transaction, so a successful call's entry
commits or rolls back with the call's writes and a refused call's entry, written after the rollback, gets its own
transaction. A lost race to the head retries from a fresh savepoint up to five times. A call in no tenant (a platform
action) goes into the platform's chain: the tenant `STACKRA_COMMAND_AUDIT_SCOPE` names, else the tenant registry's
operations tenant; its entry keeps a null `scopeId`. With neither, `dev` and `test` log `audit_write_skipped` and go
on, and a deployed environment fails boot and refuses the call (`platform_audit_scope_missing`). The pipeline hands the
driver `ctx.audit` fields already redacted and capped at 8 KiB (`actions.audit.redactFields`,
`actions.audit.maxFieldsBytes` of `@stackra/actions`).

`AuditQuery` (`access_log.audit_log_entry.search@1`, permission `access_log.audit_log_entry.read`, L1) returns a cursor
page newest first, filtered by `callId`, `key`, `actorId` (the jsonb `actor.id`), `outcome`, `from` and `to`; the
tenant is always the caller's, by the table's policy. Each item carries its chain fields, so an unfiltered page verifies
with `findAuditChainBreak`.

Pick the driver in the host's wiring: `AuditTrail` → `postgres`.

## Export (SIEM)

`ExportAuditAction` (`access_log.audit_log_entry.export@1`, permission `access_log.audit_log_entry.export`, L2) is a
job a user, a service or the platform dispatches with an optional `from`/`to`. It pages through `AuditQuery` (100 a
page, newest first) and pushes each page to the `AuditExportSink` port as one NDJSON batch: one `AuditLogEntryView` per
line, chain fields included, so the receiver verifies consecutive lines with `findAuditChainBreak`. A failed push fails
the run (`AuditExportFailedError`, retryable); a retry re-sends the range, so the receiver dedupes on `id`.

The `https` driver POSTs each batch (`content-type: application/x-ndjson`) to `AccessLogConfig.exportUrl` (HTTPS only)
with the `ACCESS_LOG_EXPORT_TOKEN` secret as a bearer token when set; Splunk HEC, Datadog, Elastic or a log shipper
takes it. No S3 driver ships: this package has no S3 client; a host's own class (`@Replaces(AuditExportSink)`) over its
object store fills that role. The driver calls only the global `fetch`, so it declares `runtimes: ["node", "worker"]`
and a service sent to `cloudflare-workers` keeps it in its Workers wiring (ADR 0542 decision 5).

```ts
// runway: config.access_log.exportUrl = https://siem.acme.example/ingest; secret ACCESS_LOG_EXPORT_TOKEN
await pipeline.execute(ExportAuditAction, { from: new Date("2026-10-01") }, { actor });
```

ZITADEL's sign-in, failed sign-in, second-factor, lockout and sign-out events enter this chain through
`@stackra/identity`'s `ZitadelAuthEventsService`, which writes them through the `AuditTrail` port (keys
`identity.idp_auth_event.<event>@1`).

## Retention

`PurgeAccessLogAction` (`access_log.access_log_entry.purge@1`) runs at 03:30 UTC once per tenant and deletes the
records older than `AccessLogConfig.retentionDays` (400 by default, about the thirteen months hot of ADR 0212 decision
6; at least 90), through `access_log.purge_access_log_entries`. It is the only delete of the table.

`PurgeAuditLogAction` (`access_log.audit_log_entry.purge@1`) runs at 03:45 UTC once per tenant and deletes the write
audit entries older than `AccessLogConfig.auditRetentionDays`: 2555 days (seven years) by default, at least 365,
overridable per environment in runway's `config.access_log` (STA-1579, STA-3977). The database function refuses a
cutoff inside 365 days whatever the config says.

## Not here

- Partitioned retention of the write audit (data-layer gap analysis, gap 6): `PurgeAuditLogAction` deletes by row
  today.
- The per-field before/after diff of a write: that is the `Historical` trait (data-layer gap 3), which `AuditQuery`
  will join once it exists.

- The daily KMS-signed checkpoint, anchoring chain heads in object-lock storage, cold storage and `stackra
  audit:verify` against a live store (ADR 0212 decisions 3 and 6): `VerifyAuditChainsAction` verifies in the database
  only.
- The audit-trail resource and its search, the `read` and `purge` permission statics, and the `Queues.Maintenance`
  queue: they need `@stackra/panel`, `@stackra/iam` and gen's `#stackra/queues`, which are not built yet. The job uses
  the default queue and its derived permission.
