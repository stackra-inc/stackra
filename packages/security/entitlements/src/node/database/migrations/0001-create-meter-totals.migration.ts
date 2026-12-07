/**
 * Stackra file contract:
 * Purpose: the first migration of the entitlements package (`entitlements.0001_create_meter_totals`): the tables the
 *          `postgres` driver of `MeterTotals` keeps, so a product can read quota totals before (or without) the usage
 *          service. `entitlements.meter_totals` holds one row per tenant, scope, meter and UTC day with that day's
 *          aggregate; `entitlements.meter_subjects` holds the hashed distinct values of a `unique` meter per day;
 *          `entitlements.meter_events` holds the id of every `usage.recorded` event already counted, so a redelivered
 *          event never counts twice.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Tenant-owned in the platform form from the start (ADR 0239 amendment, gap C): `tenant_id` is
 *           filled from `app.tenant_id` (NULL for a platform call's usage), never from input, under the one permissive
 *           policy and the restrictive write policies. A row is unique per (tenant, scope, meter, day), NULLs not
 *           distinct, so a platform call's usage rolls up as a tenant's does. No personal data: a `unique` meter's
 *           subject is stored only as its SHA-256. No `down()`: gen derives the dev inverse.
 * Runtime: node
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07); ADR 0239 (2026-11-07 amendment, gap C);
 *                     ADR 0159 (as amended); R-16 (every column has a comment and its nullability); STA-3542.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** The platform form of the tenant column. */
const PLATFORM = { setting: "app.tenant_id", match: "platform" } as const;

/** The owner column's comment. */
const OWNER =
  "The owning tenant, or NULL for a platform call's usage; filled from the call's tenant, never from input.";

/** The scope column's comment. */
const SCOPE =
  "The public id of the call's scope (ScopeRef) the usage was metered in; NULL for a platform call.";

/** Creates the rollup, distinct-subject and counted-event tables. */
export class CreateMeterTotalsMigration extends Migration {
  /** The three tables, their unique keys (NULLs not distinct) and their platform-form policies. */
  up(schema: SchemaBuilder): void {
    schema.create("meter_totals", (t: Blueprint) => {
      t.link("tenant_id").nullable().defaultSetting("app.tenant_id").comment(OWNER);
      t.string("scope_id", 63).nullable().comment(SCOPE);
      t.string("meter", 127).notNull().comment("The meter's name, as the action declares it.");
      t.timestamp("day").notNull().comment("The UTC day the usage falls in, at midnight.");
      t.string("kind", 15)
        .notNull()
        .comment("How the meter aggregates (MeterKind): count, sum, max, last or unique.");
      t.decimal("total", 38, 6)
        .notNull()
        .comment(
          "The day's aggregate: the sum for count and sum, the largest for max, the latest for last; 0 for unique.",
        );
      t.timestamp("last_at")
        .notNull()
        .comment("When the latest usage counted in this row happened; orders a last meter.");
      t.rowLevelSecurity("tenant_id", PLATFORM);
    });
    schema.create("meter_subjects", (t: Blueprint) => {
      t.link("tenant_id").nullable().defaultSetting("app.tenant_id").comment(OWNER);
      t.string("scope_id", 63).nullable().comment(SCOPE);
      t.string("meter", 127).notNull().comment("The unique meter's name.");
      t.timestamp("day").notNull().comment("The UTC day the value was seen in, at midnight.");
      t.string("subject_hash", 64)
        .notNull()
        .comment("The SHA-256 (hex) of the distinct value; the value itself is never stored.");
      t.rowLevelSecurity("tenant_id", PLATFORM);
    });
    schema.create("meter_events", (t: Blueprint) => {
      t.string("event_id", 127)
        .notNull()
        .comment("The id of a usage.recorded event already counted.");
      t.link("tenant_id").nullable().defaultSetting("app.tenant_id").comment(OWNER);
      t.timestamp("counted_at").notNull().comment("When the event was counted.");
      t.primary(["event_id"]);
      t.rowLevelSecurity("tenant_id", PLATFORM);
    });
    // raw-sql: a unique index with NULLS NOT DISTINCT has no blueprint form; the driver upserts on both
    schema.sql(
      "-- squawk-ignore require-concurrent-index-creation\n" +
        'create unique index "idx_meter_totals_owner_day" on "entitlements"."meter_totals" ' +
        '("tenant_id", "scope_id", "meter", "day") nulls not distinct',
      { inverse: 'drop index if exists "entitlements"."idx_meter_totals_owner_day"' },
    );
    schema.sql(
      "-- squawk-ignore require-concurrent-index-creation\n" +
        'create unique index "idx_meter_subjects_owner_day" on "entitlements"."meter_subjects" ' +
        '("tenant_id", "scope_id", "meter", "day", "subject_hash") nulls not distinct',
      { inverse: 'drop index if exists "entitlements"."idx_meter_subjects_owner_day"' },
    );
  }
}
