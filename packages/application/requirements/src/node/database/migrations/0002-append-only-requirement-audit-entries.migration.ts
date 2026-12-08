/**
 * Stackra file contract:
 * Purpose: makes `requirements.requirement_audit_entries` append-only: no session can change an audit entry.
 * Boundary: a frozen snapshot, never edited once on main; it imports only @stackra/database. `t.appendOnly()` revokes
 *           `UPDATE` from public and the migrating role, and the model's `AppendOnly` trait refuses updates and deletes
 *           in the ORM; the package never deletes an entry.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended); STA-3735 ("with an audit trail").
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** The trail is written once and never changed. */
export class AppendOnlyRequirementAuditEntriesMigration extends Migration {
  /** Revokes `UPDATE` on `requirement_audit_entries`. */
  up(schema: SchemaBuilder): void {
    schema.table("requirement_audit_entries", (t: Blueprint) => {
      t.appendOnly();
    });
  }
}
