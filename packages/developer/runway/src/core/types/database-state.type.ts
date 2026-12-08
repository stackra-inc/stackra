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
  /** False when the database is not on the cluster; every other field is then empty. */
  readonly exists: boolean;
  /** The role that owns the database, when it exists. */
  readonly owner?: string;
  /** The database's connection limit, when it exists. */
  readonly connectionLimit?: number;
  /** The database's collation, when it exists. */
  readonly collate?: string;
  /** The database's character classification, when it exists. */
  readonly ctype?: string;
  /** The database's comment, which marks it as managed by Runway. */
  readonly comment?: string;
  /** `CONNECT` is not granted to `PUBLIC`. */
  readonly publicConnectRevoked?: boolean;
  /** Each schema in the database with its owner. */
  readonly schemas: readonly { readonly name: string; readonly owner: string }[];
  /** Each live role of the database with its login, limit, settings and memberships. */
  readonly roles: readonly LiveRole[];
  /** Each extension installed in the database with its version and schema. */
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
