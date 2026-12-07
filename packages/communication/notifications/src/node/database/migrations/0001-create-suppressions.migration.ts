/**
 * Stackra file contract:
 * Purpose: the first migration of the notifications package (`notifications.0001_create_suppressions`): the
 *          `notifications.suppressions` table that `PostgresSuppressionListDriver` keeps the suppression list in, one
 *          row per owner, channel and address hash, with the reason and the time.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Tenant-owned in the platform form from the start (ADR 0239 amendment, gap C): `tenant_id` is
 *           filled from `app.tenant_id` (NULL for a platform row, which every tenant reads and honours) and never
 *           from input. One entry per `(tenant_id, channel, address_hash)`, NULLs not distinct, through a unique index
 *           (a primary key cannot hold the nullable owner), written with `schema.sql` because the blueprint has no
 *           NULLS NOT DISTINCT form. The address itself is never stored: `address_hash` is `suppressionKey`'s SHA-256
 *           hex (ADR 0134). No `down()`: gen derives the dev inverse.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended); ADR 0239 (2026-11-07 amendment, gap C); ADR 0134; R-16 (every column has
 *                     a comment and its nullability); STA-3543.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the suppression table. */
export class CreateSuppressionsMigration extends Migration {
  /** The table, its owner column and platform-form policies, then the one-entry-per-owner index. */
  up(schema: SchemaBuilder): void {
    schema.create("suppressions", (t: Blueprint) => {
      t.string("channel", 16)
        .notNull()
        .comment("The channel the address is suppressed on: mail, sms or whatsapp.");
      t.string("address_hash", 64)
        .notNull()
        .comment(
          "The SHA-256 hex of the channel and the trimmed, lower-cased address; never the address.",
        );
      t.string("reason", 16)
        .notNull()
        .comment("Why it is suppressed: bounced, complained or manual.");
      t.timestamp("suppressed_at")
        .notNull()
        .comment("When it was suppressed, or last suppressed again.");
      t.link("tenant_id")
        .nullable()
        .defaultSetting("app.tenant_id")
        .comment(
          "The owning tenant, or NULL for a platform entry every tenant honours; filled from the call's tenant, never from input.",
        );
      t.rowLevelSecurity("tenant_id", { setting: "app.tenant_id", match: "platform" });
    });
    // raw-sql: a unique index with NULLS NOT DISTINCT has no blueprint form; `add` upserts on it
    schema.sql(
      "-- squawk-ignore require-concurrent-index-creation\n" +
        'create unique index "idx_suppressions_tenant_id_channel_address_hash" on "notifications"."suppressions" ' +
        '("tenant_id", "channel", "address_hash") nulls not distinct',
      {
        inverse:
          'drop index if exists "notifications"."idx_suppressions_tenant_id_channel_address_hash"',
      },
    );
  }
}
