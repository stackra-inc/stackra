/**
 * Stackra file contract:
 * Purpose: `DataSpecs`, everything one database needs in one environment, derived from its cluster and declaration by
 *          `dataSpecsOf`: the database, its schemas, extensions, role groups, grants, vault target and Hyperdrive.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { DatabaseSpec } from "#core/types/database-spec.type";
import type { ExtensionSpec } from "#core/types/extension-spec.type";
import type { GrantSpec } from "#core/types/grant-spec.type";
import type { HyperdriveSpec } from "#core/types/hyperdrive-spec.type";
import type { DataRoleRef } from "#core/types/data-role-ref.type";
import type { RoleSpec } from "#core/types/role-spec.type";
import type { SchemaSpec } from "#core/types/schema-spec.type";
import type { VaultTarget } from "#core/types/vault-target.type";

/** One database's derived specs. */
export interface DataSpecs {
  /** The database to create, with its owner, collation and connection limit. */
  readonly database: DatabaseSpec;
  /** The schemas to create in the database. */
  readonly schemas: readonly SchemaSpec[];
  /** The approved extensions to create, each in its schema. */
  readonly extensions: readonly ExtensionSpec[];
  /** Every role group of the database, with its logins and settings. */
  readonly roles: readonly RoleSpec[];
  /** Each login role group's reference, for rotation, with the endpoint its URL names. */
  readonly logins: readonly DataRoleRef[];
  /** The grants that give each role group its privileges. */
  readonly grant: GrantSpec;
  /** The vault root; each role writes under `<path>/<kind>`. */
  readonly vault: VaultTarget;
  /** Present when the database serves a Workers target. */
  readonly hyperdrive?: HyperdriveSpec;
}
