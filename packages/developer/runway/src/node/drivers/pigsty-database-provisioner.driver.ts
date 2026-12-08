/**
 * Stackra file contract:
 * Purpose: `PigstyDatabaseProvisionerDriver`, the `pigsty` driver of the `DatabaseProvisioner` port (ADR 0544
 *          Contract): Pigsty stays the one source of truth for what exists on a Pigsty cluster. A database, schema or
 *          extension that does not exist yet is created by Pigsty's own database playbook for that one database
 *          (`bin/pgsql-db <cluster> <db>`), and a role group or login alternate by Pigsty's user playbook for that one
 *          role (`bin/pgsql-user <cluster> <role>`), from the `pg_databases` / `pg_users` entries `runway data render`
 *          wrote into the inventory (never a password). Everything else (alignment of an existing object, grants,
 *          default privileges, lock-down, passwords, rotation, retirement, describe, archive and drop's checks) is the
 *          composed `postgres` driver's SQL. Drop removes the database through the `postgres` driver after its checks;
 *          the inventory entry is removed by the next render (the declaration no longer lists it).
 * Boundary: the playbooks run on the admin node in Pigsty's home through the injected `CommandRunner` (a fake in
 *           tests),
 *           limited to the one cluster and the one database or role; the cluster-wide install playbook is never run.
 *           A playbook runs only when the object is missing, so a re-apply on an unchanged declaration runs none and
 *           answers `unchanged`. Pigsty's output passes through no log here: only the step names are answered.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 2, 8, 9; Contract; proposed, STA-3616); ADR 0263.
 */
import { Driver } from "@stackra/container";

import { assertExtensionAllowed } from "#core/functions/assert-extension-allowed.function";
import { DatabaseProvisioner } from "#core/ports/database-provisioner.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { DatabaseRef } from "#core/types/database-ref.type";
import type { DatabaseSpec } from "#core/types/database-spec.type";
import type { DatabaseState } from "#core/types/database-state.type";
import type { DeletionConfirmation } from "#core/types/deletion-confirmation.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { ExtensionSpec } from "#core/types/extension-spec.type";
import type { GrantSpec } from "#core/types/grant-spec.type";
import type { RoleRef } from "#core/types/role-ref.type";
import type { RoleSpec } from "#core/types/role-spec.type";
import type { RotationRecord } from "#core/types/rotation-record.type";
import type { SchemaSpec } from "#core/types/schema-spec.type";
import type { VaultTarget } from "#core/types/vault-target.type";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** Pigsty's home on the admin node (its installer's default). */
const PIGSTY_HOME = "/home/dataadmin/pigsty";

/** Merges two outcomes: created wins over altered, altered over unchanged; steps in order. */
function merge(first: EnsureOutcome, second: EnsureOutcome): EnsureOutcome {
  const rank = { unchanged: 0, altered: 1, created: 2 } as const;
  const status = rank[first.status] >= rank[second.status] ? first.status : second.status;
  return { status, steps: [...first.steps, ...second.steps] };
}

/**
 * Pigsty's playbooks for creation, the `postgres` driver for the rest.
 *
 * @example
 * const provisioner = new PigstyDatabaseProvisionerDriver({ sql: new PostgresDatabaseProvisionerDriver({ connect }) });
 * await provisioner.ensureDatabase(specs.database); // runs bin/pgsql-db eu-main pay_main_production when missing
 */
export class PigstyDatabaseProvisionerDriver extends Driver(DatabaseProvisioner) {
  /** The driver's name. */
  readonly driver: string = "pigsty";

  /** The composed SQL driver. */
  readonly sql: DatabaseProvisioner;

  /** Runs one command on the admin node; a test passes a fake. */
  readonly runner: CommandRunner;

  /** Pigsty's home on the admin node. */
  readonly home: string;

  /**
   * @param options.sql - the `postgres` driver this one composes.
   * @param options.runner - the command runner (`runProgram` by default; the job runs on the admin node).
   * @param options.home - Pigsty's home (`/home/dataadmin/pigsty` by default).
   */
  constructor(options: {
    readonly sql: DatabaseProvisioner;
    readonly runner?: CommandRunner;
    readonly home?: string;
  }) {
    super();
    this.sql = options.sql;
    this.runner = options.runner ?? runProgram;
    this.home = options.home ?? PIGSTY_HOME;
  }

  /** Pigsty's database playbook when the database is missing, then the SQL alignment. */
  override async ensureDatabase(spec: DatabaseSpec): Promise<EnsureOutcome> {
    const exists = (await this.state(spec)).exists;
    const created = exists
      ? undefined
      : await this.playbook("pgsql-db", spec.cluster, spec.database);
    const aligned = await this.sql.ensureDatabase(spec);
    return created === undefined ? aligned : merge(created, aligned);
  }

  /** The database playbook creates the declared schemas; a missing one re-runs it, then SQL aligns the owner. */
  override async ensureSchema(spec: SchemaSpec): Promise<EnsureOutcome> {
    const found = (await this.state(spec)).schemas.some((schema) => schema.name === spec.schema);
    const created = found
      ? undefined
      : await this.playbook("pgsql-db", spec.cluster, spec.database);
    const aligned = await this.sql.ensureSchema(spec);
    return created === undefined ? aligned : merge(created, aligned);
  }

  /** Allowlist first; the database playbook creates a missing extension; SQL handles a version change. */
  override async ensureExtension(
    spec: ExtensionSpec,
    allowlist: readonly string[],
  ): Promise<EnsureOutcome> {
    assertExtensionAllowed(spec.name, allowlist);
    const found = (await this.state(spec)).extensions.some(
      (extension) => extension.name === spec.name,
    );
    const created = found
      ? undefined
      : await this.playbook("pgsql-db", spec.cluster, spec.database);
    const aligned = await this.sql.ensureExtension(spec, allowlist);
    return created === undefined ? aligned : merge(created, aligned);
  }

  /** Pigsty's user playbook for the group and each missing alternate, then the SQL alignment. */
  override async ensureRole(spec: RoleSpec): Promise<EnsureOutcome> {
    const roles = new Set((await this.state(spec)).roles.map((role) => role.name));
    let done: EnsureOutcome = { status: "unchanged", steps: [] };
    for (const name of [spec.role, ...spec.alternates])
      if (!roles.has(name))
        done = merge(done, await this.playbook("pgsql-user", spec.cluster, name));
    return merge(done, await this.sql.ensureRole(spec));
  }

  /** SQL: grants, default privileges and lock-down. */
  override grant(spec: GrantSpec): Promise<EnsureOutcome> {
    return this.sql.grant(spec);
  }

  /** SQL: a verifier on the inactive alternate, the password to the vault. */
  override rotateCredentials(
    role: RoleRef,
    target: VaultTarget,
    vault: VaultWriter,
  ): Promise<RotationRecord> {
    return this.sql.rotateCredentials(role, target, vault);
  }

  /** SQL: `NOLOGIN` on the replaced alternate. */
  override retireCredentials(role: RoleRef, alternate: "a" | "b"): Promise<EnsureOutcome> {
    return this.sql.retireCredentials(role, alternate);
  }

  /** SQL: the live description. */
  override describe(database: DatabaseRef): Promise<DatabaseState> {
    return this.sql.describe(database);
  }

  /** SQL: archive, with its checks. */
  override archiveDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    return this.sql.archiveDatabase(database, confirm);
  }

  /** SQL: drop, with its checks; the next render leaves the database out of `pg_databases`. */
  override dropDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    return this.sql.dropDatabase(database, confirm);
  }

  /** Runs one of Pigsty's per-object scripts and answers its step name. */
  private async playbook(
    script: "pgsql-db" | "pgsql-user",
    cluster: string,
    name: string,
  ): Promise<EnsureOutcome> {
    await this.runner(`bin/${script}`, [cluster, name], { cwd: this.home });
    return { status: "created", steps: [`bin/${script} ${cluster} ${name}`] };
  }

  /** The live state of the spec's database. */
  private state(ref: DatabaseRef): Promise<DatabaseState> {
    return this.sql.describe(ref);
  }
}
