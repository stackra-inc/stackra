/**
 * Stackra file contract:
 * Purpose: the fifth migration of the access-log package: adds `key_id` to `access_log.access_log_entries` and
 *          `access_log.audit_log_entries`, the id of the chain key that signed each link (STA-3977 F1). A null key id
 *          is a plain SHA-256 link, which every row written before this migration is, so they still verify.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. The columns are nullable with no default, so adding them rewrites nothing and takes no long lock
 *           (the `refuse_update` triggers fire on row updates, not on a column add). Each comment equals the model
 *           field's docblock. No `down()`: gen derives the dev inverse (drop the columns); production is forward only.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended: snapshots, expand-only, comments and nullability); ADR 0212 (decision 3,
 *                     amendment of 2026-12-09: keyed chains); STA-3977.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Adds the key id column to both chained tables. */
export class ChainKeyIdMigration extends Migration {
  /** One nullable column per table. */
  up(schema: SchemaBuilder): void {
    schema.table("access_log_entries", (t: Blueprint) => {
      t.string("key_id", 32)
        .nullable()
        .comment(
          "The id of the chain key that signed the record, or null for a plain SHA-256 link.",
        );
    });
    schema.table("audit_log_entries", (t: Blueprint) => {
      t.string("key_id", 32)
        .nullable()
        .comment(
          "The id of the chain key that signed the record, or null for a plain SHA-256 link.",
        );
    });
  }
}
