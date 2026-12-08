/**
 * Stackra file contract:
 * Purpose: the `DatabaseProvisioner` port: what lives inside a cluster, per app (ADR 0544 decisions 6 to 10): the
 *          database, its schemas, role groups and their login alternates, grants and default privileges with the
 *          lock-down, extensions within the cluster's allowlist, credential rotation into the vault, the retirement of
 *          a replaced alternate, the live description for plan and drift, and the guarded archive and drop.
 * Boundary: an abstract class that is its own token. Every write is idempotent: an unchanged declaration answers
 *           `unchanged` and runs nothing. A driver acts as the cluster's admin role, whose credentials it reads by
 *           NAME from the job; nothing in an input or an output carries a secret value. `rotateCredentials` generates
 *           the password inside the driver, sets only its SCRAM verifier, and hands the password to `vault` blind.
 *           `ensureExtension` refuses a name outside `allowlist` before any SQL or playbook. Archive and drop refuse
 *           while `deletionProtection` is on or the confirmation does not repeat the live name. A driver revokes only
 *           on objects that carry Runway's `managed-by` comment and never drops what it did not create. Drivers:
 *           `postgres` (plain SQL), `pigsty` (Pigsty's playbooks, composing `postgres`) and `memory`.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 6, 7, 8, 9, 10; Contract; proposed, STA-3616); ADR 0263; ADR 0173.
 */
import { Port } from "@stackra/contracts";

import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { DatabaseRef } from "#core/types/database-ref.type";
import type { DatabaseSpec } from "#core/types/database-spec.type";
import type { DatabaseState } from "#core/types/database-state.type";
import type { DeletionConfirmation } from "#core/types/deletion-confirmation.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { ExtensionSpec } from "#core/types/extension-spec.type";
import type { GrantSpec } from "#core/types/grant-spec.type";
import type { DataRoleRef } from "#core/types/data-role-ref.type";
import type { RoleSpec } from "#core/types/role-spec.type";
import type { RotationRecord } from "#core/types/rotation-record.type";
import type { SchemaSpec } from "#core/types/schema-spec.type";
import type { VaultTarget } from "#core/types/vault-target.type";

/** The per-app provisioning layer. */
export abstract class DatabaseProvisioner extends Port {
  /** The driver's name (`postgres`, `pigsty`, `memory`). */
  abstract readonly driver: string;

  /** Creates the database, or aligns its owner, connection limit, comment and lock-down. */
  abstract ensureDatabase(spec: DatabaseSpec): Promise<EnsureOutcome>;

  /** Creates the schema owned by the owner role, or hands it to the owner. */
  abstract ensureSchema(spec: SchemaSpec): Promise<EnsureOutcome>;

  /** Creates the group and its alternates, or aligns their limits and settings. */
  abstract ensureRole(spec: RoleSpec): Promise<EnsureOutcome>;

  /** Declared privileges, default privileges and lock-down; revokes undeclared ones on managed objects only. */
  abstract grant(spec: GrantSpec): Promise<EnsureOutcome>;

  /** Refuses a name outside `allowlist` before any SQL or playbook. */
  abstract ensureExtension(
    spec: ExtensionSpec,
    allowlist: readonly string[],
  ): Promise<EnsureOutcome>;

  /** Sets a SCRAM verifier on the inactive alternate, writes the password through `vault`, answers names only. */
  abstract rotateCredentials(
    role: DataRoleRef,
    target: VaultTarget,
    vault: VaultWriter,
  ): Promise<RotationRecord>;

  /** `NOLOGIN` on the alternate a rotation replaced, after its grace period. */
  abstract retireCredentials(role: DataRoleRef, alternate: "a" | "b"): Promise<EnsureOutcome>;

  /** Live state of one database for plan and drift. */
  abstract describe(database: DatabaseRef): Promise<DatabaseState>;

  /** Revokes `CONNECT` and disables the logins; refused under protection or without the confirmation. */
  abstract archiveDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome>;

  /** Drops the database and its roles; refused under protection, without the confirmation or a fresh backup. */
  abstract dropDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome>;
}
