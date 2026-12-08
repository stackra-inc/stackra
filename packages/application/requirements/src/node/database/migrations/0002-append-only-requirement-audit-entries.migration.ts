/**
 * Stackra file contract:
 * Purpose: makes `requirements.requirement_audit_entries` append-only: no session of the service can change or delete
 *          an audit entry.
 * Boundary: a frozen snapshot, never edited once on main; it imports only @stackra/database. `t.appendOnly()` revokes
 *           `UPDATE` (and `DELETE`) from the service role, matching the model's `AppendOnly` trait.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended); STA-3735 ("with an audit trail").
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** The trail is written once and never rewritten. */
export class AppendOnlyRequirementAuditEntriesMigration extends Migration {
  /** Revokes every change to `requirement_audit_entries` from the service's sessions. */
  up(schema: SchemaBuilder): void {
    schema.table("requirement_audit_entries", (t: Blueprint) => {
      t.appendOnly();
    });
  }
}
