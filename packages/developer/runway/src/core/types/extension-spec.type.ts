/**
 * Stackra file contract:
 * Purpose: `ExtensionSpec`, one extension a database asks for, in its extensions schema, optionally pinned.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { DatabaseRef } from "#core/types/database-ref.type";

/** One extension as declared. */
export interface ExtensionSpec extends DatabaseRef {
  /** Its SQL name. */
  readonly name: string;
  /** The schema it is created in (never `public`). */
  readonly schema: string;
  /** A pinned version, from the database or its cluster's allowlist. */
  readonly version?: string;
}
