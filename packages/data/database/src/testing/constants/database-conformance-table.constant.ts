/**
 * Stackra file contract:
 * Purpose: `DATABASE_CONFORMANCE_TABLE`, the row-level-secured table the shared `Database` suite reads and writes
 *          (`stackra_conformance.items`: id, scope id, label), whose policy admits a row only when its scope id equals
 *          the transaction's `app.scope_id`.
 * Boundary: data only. The schema and table names are the suite's own, never a module's, so the suite can run against
 *           any disposable database next to an app's tables.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */

/** The suite's schema and table. */
export const DATABASE_CONFORMANCE_TABLE = {
  /** The schema the suite creates and drops, apart from every product schema. */
  schema: "stackra_conformance",
  /** The suite's one tenant table, schema-qualified, under forced row-level security. */
  table: "stackra_conformance.items",
} as const;
