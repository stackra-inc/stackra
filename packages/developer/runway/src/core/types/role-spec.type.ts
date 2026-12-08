/**
 * Stackra file contract:
 * Purpose: `RoleSpec`, one declared role group: its kind, login alternates, limits, timeouts and `search_path`.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { DatabaseRef } from "#core/types/database-ref.type";

/** One role group as declared. */
export interface RoleSpec extends DatabaseRef {
  /** The group role (`<db>_<kind>`); it holds every grant and never logs in. */
  readonly role: string;
  /** The role kind: owner, migrator, app, hd, ro or analytics. */
  readonly kind: DataRoleKind;
  /** The two login alternates (`<role>_a`, `<role>_b`); empty for the owner, which has no login. */
  readonly alternates: readonly string[];
  /** False for a disabled kind (`analytics` by default): the group exists without members that can log in. */
  readonly enabled: boolean;
  /** Each alternate's `CONNECTION LIMIT`; -1 for none. */
  readonly connectionLimit: number;
  /** `ALTER ROLE ... IN DATABASE ... SET` values, by Postgres parameter name; empty for the owner. */
  readonly settings: Readonly<Record<string, string>>;
  /** Days between rotations; absent for the owner. */
  readonly rotateDays?: number;
}
