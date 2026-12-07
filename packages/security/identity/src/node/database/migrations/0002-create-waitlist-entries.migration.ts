/**
 * Stackra file contract:
 * Purpose: the second migration of the identity package (`identity.0002_create_waitlist_entries`): the table of
 *          `WaitlistEntry`, one row per email waiting to sign up (or admitted) while sign-up is gated (STA-3546).
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Partner macros write the conventions: `hasPublicId`, `timestamps`, and @stackra/tenancy's
 *           `belongsToTenant({ nullable: true })` (the platform form: a NULL row is the platform's waitlist, a tenant's
 *           row its own, under the forced `equalsOrUnset` policy, so neither reads the other's emails). Every column
 *           states its nullability and a comment equal to the model field's docblock. One entry per owner and email:
 *           a unique index with NULLs not distinct, which has no blueprint form, so it is raw SQL with its inverse; the
 *           table is new in this transaction, so it builds inside it. The two owner-led indexes serve the admin list's status filter and its sort. No
 *           `down()`: gen derives the dev inverse.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended: snapshots, partner macros, comments and nullability); ADR 0239 (the
 *                     platform form); ADR 0231 (index and key names); `.agents/rules/tenancy.md`; STA-3546.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the waitlist entries table and its one-entry-per-email index. */
export class CreateWaitlistEntriesMigration extends Migration {
  /** The table with its owner column and policy, then the unique index over the owner and the email. */
  up(schema: SchemaBuilder): void {
    schema.create("waitlist_entries", (t: Blueprint) => {
      t.hasPublicId("wle");
      t.belongsToTenant({ nullable: true });
      t.timestamps();
      t.string("email", 254)
        .notNull()
        .comment(
          "The email the person joined with, trimmed and lower-cased; unique per owner; personal data.",
        );
      t.enum("status", ["waiting", "admitted"])
        .notNull()
        .default("waiting")
        .comment("Waiting, or admitted and so allowed to sign up while sign-up is gated.");
      t.timestamp("admitted_at")
        .nullable()
        .comment("When the entry was admitted; null while it waits.");
      t.string("admitted_by", 64)
        .nullable()
        .comment(
          "The public id of the person or agent who admitted or invited it; null while it waits.",
        );
      t.boolean("invited")
        .notNull()
        .default(false)
        .comment(
          "True when an admin invited the email directly instead of admitting a waiting entry.",
        );
      t.index(["tenant_id", "status", "created_at"]);
      t.index(["tenant_id", "created_at"]);
    });
    // raw-sql: a unique index with NULLS NOT DISTINCT has no blueprint form; one entry per owner and email
    schema.sql(
      'create unique index "uq_waitlist_entries_tenant_id_email" on "identity"."waitlist_entries" ' +
        '("tenant_id", "email") nulls not distinct',
      { inverse: 'drop index if exists "identity"."uq_waitlist_entries_tenant_id_email"' },
    );
  }
}
