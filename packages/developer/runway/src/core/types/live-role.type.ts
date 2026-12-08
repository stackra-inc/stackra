/**
 * Stackra file contract:
 * Purpose: `LiveRole`, one live role of a Figentra Data database as `describe` reads it: login, limit, per-database
 *          settings, memberships, the managed mark, whether it has a password and when it was rotated (ADR 0544).
 * Boundary: type only; never a password.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One live role. */
export interface LiveRole {
  /** The role's name on the cluster. */
  readonly name: string;
  /** True when the role can log in. */
  readonly login: boolean;
  /** The role's connection limit; -1 for none. */
  readonly connectionLimit: number;
  /** `ALTER ROLE ... IN DATABASE` settings of this database. */
  readonly settings: Readonly<Record<string, string>>;
  /** Roles it is a member of. */
  readonly memberOf: readonly string[];
  /** Holds the `managed-by: runway` comment. */
  readonly managed: boolean;
  /** Has a password set (never the password). */
  readonly hasPassword: boolean;
  /** When Runway last gave it a password (ISO time, from its `managed-by` comment); absent before the first. */
  readonly rotatedAt?: string;
}
