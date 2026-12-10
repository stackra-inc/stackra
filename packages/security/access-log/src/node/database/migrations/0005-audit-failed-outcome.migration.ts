/**
 * Stackra file contract:
 * Purpose: the fifth migration of the access-log package: widens the outcome check of `access_log.audit_log_entries` to
 *          accept `failed`, the outcome of an action that ended in an internal failure (STA-3958). Without it the
 *          `postgres` audit trail could not store that entry, and the failure would leave no evidence.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name and code is a
 *           literal. The new check is added `not valid`: every existing row already passed the narrower check it
 *           replaces, so no scan or long lock is needed. The inverse restores the check without `failed` (also `not
 *           valid`, so a down migration never fails on a stored `failed` row).
 * Runtime: node
 * Governing contract: ADR 0159 (as amended: snapshots, expand-only); ADR 0212 (decision 1, as amended 9 Dec 2026 by
 *                     STA-3958); ADR 0231 (check names).
 */
import { Migration, type SchemaBuilder } from "@stackra/database";

/** Widens the audit record's outcome check to `ok`, `refused` and `failed`. */
export class AuditFailedOutcomeMigration extends Migration {
  /** One statement: drop the old check and add the wider one, unvalidated. */
  up(schema: SchemaBuilder): void {
    schema.sql(
      `alter table "access_log"."audit_log_entries" drop constraint if exists "ck_audit_log_entries_outcome", add constraint "ck_audit_log_entries_outcome" check ("outcome" in ('ok', 'refused', 'failed')) not valid`,
      {
        inverse: `alter table "access_log"."audit_log_entries" drop constraint if exists "ck_audit_log_entries_outcome", add constraint "ck_audit_log_entries_outcome" check ("outcome" in ('ok', 'refused')) not valid`,
      },
    );
  }
}
