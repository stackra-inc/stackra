/**
 * Stackra file contract:
 * Purpose: `GrantSpec`, the declared privileges of one database: the owner, the schemas, and each role group's kind,
 *          from which `dataGrantStatements` derives grants, default privileges and the lock-down.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { DatabaseRef } from "#core/types/database-ref.type";

/** A database's privileges as declared. */
export interface GrantSpec extends DatabaseRef {
  /** The owner role. */
  readonly owner: string;
  /** The schemas the owner owns, application schemas first. */
  readonly schemas: readonly string[];
  /** The schema extensions live in; every role may use it. */
  readonly extensionsSchema: string;
  /** Each role group with its kind; analytics may narrow its schemas. */
  readonly roles: readonly {
    readonly role: string;
    readonly kind: DataRoleKind;
    readonly schemas?: readonly string[];
  }[];
}
