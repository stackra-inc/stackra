/**
 * Stackra file contract:
 * Purpose: `DatabaseState`, the live state of one database as `DatabaseProvisioner.describe` reads it, for `planData`
 *          and
 *          drift.
 * Boundary: type only; `hasPassword` says whether a password is set, never what it is.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { LiveRole } from "#core/types/live-role.type";

/** One live database, or `exists: false`. */
export interface DatabaseState {
  readonly exists: boolean;
  readonly owner?: string;
  readonly connectionLimit?: number;
  readonly collate?: string;
  readonly ctype?: string;
  readonly comment?: string;
  /** `CONNECT` is not granted to `PUBLIC`. */
  readonly publicConnectRevoked?: boolean;
  readonly schemas: readonly { readonly name: string; readonly owner: string }[];
  readonly roles: readonly LiveRole[];
  readonly extensions: readonly {
    readonly name: string;
    readonly version: string;
    readonly schema: string;
  }[];
  /** Privileges held on the database's schemas, as `<role>:<schema>:<privilege>`. */
  readonly grants: readonly string[];
  /** Connections now open to the database. */
  readonly connections?: number;
}
