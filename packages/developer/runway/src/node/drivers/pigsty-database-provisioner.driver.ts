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
 *           tests), limited to the one cluster and the one database or role; the cluster-wide install playbook is
 *           never run. A playbook runs only when the object is missing, so a re-apply on an unchanged declaration runs
 *           none and answers `unchanged`. A new database's owner role is created by the user playbook first, because
 *           Pigsty's database playbook creates the database `OWNER` that role and fails when it does not exist yet.
 *           Pigsty's output passes through no log here, and a failed playbook is reported by its script, target and
 *           exit code only: its stderr is dropped, because an Ansible failure can echo the extra-vars file (which
 *           holds vault values) and `maskSecrets` cannot mask values this job never read.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 2, 8, 9; Contract; proposed, STA-3616); ADR 0263.
 */
import { homedir } from "node:os";
import { join } from "node:path";

import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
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
import type { DataRoleRef } from "#core/types/data-role-ref.type";
import type { RoleSpec } from "#core/types/role-spec.type";
import type { RotationRecord } from "#core/types/rotation-record.type";
import type { SchemaSpec } from "#core/types/schema-spec.type";
import type { VaultTarget } from "#core/types/vault-target.type";
import { PostgresDatabaseProvisionerDriver } from "#node/drivers/postgres-database-provisioner.driver";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** Pigsty's home on the admin node: its installer's default, `~/pigsty` of the admin user the job runs as. */
const PIGSTY_HOME = join(homedir(), "pigsty");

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
 * const provisioner = Object.assign(new PigstyDatabaseProvisionerDriver(), { sql: postgresDriver });
 * await provisioner.ensureDatabase(specs.database); // runs bin/pgsql-db eu-main pay_main_production when missing
 */
export class PigstyDatabaseProvisionerDriver extends Driver(DatabaseProvisioner) {
  /** The driver's name. */
  readonly driver: string = "pigsty";

  /** The composed SQL driver (a `postgres` driver with its admin connector; a memory driver in tests). */
  sql: DatabaseProvisioner = new PostgresDatabaseProvisionerDriver();

  /** Runs one command on the admin node (`runProgram`; the job runs on the admin node); a test passes a fake. */
  runner: CommandRunner = runProgram;

  /** Pigsty's home on the admin node. */
  home: string = PIGSTY_HOME;

  /** Pigsty's user playbook for a missing owner, its database playbook when the database is missing, then SQL. */
  override async ensureDatabase(spec: DatabaseSpec): Promise<EnsureOutcome> {
    const state = await this.state(spec);
    let created: EnsureOutcome = { status: "unchanged", steps: [] };
    if (!state.exists) {
      // The database playbook creates the database OWNER its owner role: that role must exist first.
      if (!state.roles.some((role) => role.name === spec.owner))
        created = merge(created, await this.playbook("pgsql-user", spec.cluster, spec.owner));
      created = merge(created, await this.playbook("pgsql-db", spec.cluster, spec.database));
    }
    return merge(created, await this.sql.ensureDatabase(spec));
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
    role: DataRoleRef,
    target: VaultTarget,
    vault: VaultWriter,
  ): Promise<RotationRecord> {
    return this.sql.rotateCredentials(role, target, vault);
  }

  /** SQL: `NOLOGIN` on the replaced alternate. */
  override retireCredentials(role: DataRoleRef, alternate: "a" | "b"): Promise<EnsureOutcome> {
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
    const step = `bin/${script} ${cluster} ${name}`;
    try {
      await this.runner(`bin/${script}`, [cluster, name], { cwd: this.home });
    } catch (error) {
      // Only the exit code is kept: the runner's message carries the playbook's stderr, which may echo vault values.
      const code = (error as { cause?: { code?: unknown } } | undefined)?.cause?.code;
      throw new RunwayUnresolvedError(
        `${step} failed${typeof code === "number" ? ` (exit ${code})` : ""}; rerun it on the admin node to read its output (not quoted here: a playbook can print vault values)`,
      );
    }
    return { status: "created", steps: [step] };
  }

  /** The live state of the spec's database. */
  private state(ref: DatabaseRef): Promise<DatabaseState> {
    return this.sql.describe(ref);
  }
}
