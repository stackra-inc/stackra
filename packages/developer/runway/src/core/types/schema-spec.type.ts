/**
 * Stackra file contract:
 * Purpose: `SchemaSpec`, one schema the database's owner role owns (the extensions schema included).
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { DatabaseRef } from "#core/types/database-ref.type";

/** One schema as declared. */
export interface SchemaSpec extends DatabaseRef {
  /** The schema name. */
  readonly schema: string;
  /** Its owner (`<db>_owner`). */
  readonly owner: string;
}
