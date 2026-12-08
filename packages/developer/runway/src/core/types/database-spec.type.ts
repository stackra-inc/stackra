/**
 * Stackra file contract:
 * Purpose: `DatabaseSpec`, the declared state of one database: its owner role, connection limit, locale, the lock-down
 *          and the management comment.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { DatabaseRef } from "#core/types/database-ref.type";

/** One database as declared. */
export interface DatabaseSpec extends DatabaseRef {
  /** The no-login owner role (`<db>_owner`). */
  readonly owner: string;
  /** `CONNECTION LIMIT`; -1 for none. */
  readonly connectionLimit: number;
  /** Fixed at creation; a difference is `replace-refused`. */
  readonly locale: {
    readonly provider: "libc" | "icu";
    readonly collate: string;
    readonly ctype: string;
    readonly icuLocale?: string;
  };
  /** Always true: `CONNECT` is revoked from `PUBLIC` (ADR 0544 decision 6, lock-down). */
  readonly revokeConnect: true;
  /** `managed-by: runway <resource>`, the mark Runway checks before it revokes or drops. */
  readonly comment: string;
  /** Archive and drop are refused while it is true. */
  readonly deletionProtection: boolean;
}
