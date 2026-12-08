/**
 * Stackra file contract:
 * Purpose: `MemoryDatabaseProvisionerDriver`, the `memory` driver of the `DatabaseProvisioner` port (ADR 0544
 *          Contract): a cluster held in a map, for unit tests, `runway data plan --driver memory` dry runs and the
 *          conformance suite. It keeps what the `postgres` driver keeps (database, schemas, roles and their login
 *          alternates, grant tokens, extensions) and answers `describe` from it, so a re-apply on an unchanged
 *          declaration answers `unchanged` everywhere, exactly as it must against a real cluster.
 * Boundary: no network, no SQL, no secret kept: a rotation generates a password, hands it to the `VaultWriter` blind
 *           and
 *           remembers only that the alternate now has one (`hasPassword`) and when. It refuses what the real drivers
 *           refuse: an extension outside the allowlist, a database or role created by someone else (no `managed-by`
 *           comment), archive or drop under deletion protection or without the confirmation, and (drop) without a final
 *           backup taken within the hour.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 6, 7, 9, 10; Contract; proposed, STA-3616); ADR 0263 (ports and drivers).
 */
import { randomBytes } from "node:crypto";

import { Driver } from "@stackra/container";

import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { assertExtensionAllowed } from "#core/functions/assert-extension-allowed.function";
import { dataGrantTokens } from "#core/functions/data-grant-tokens.function";
import { isDataManaged } from "#core/functions/is-data-managed.function";
import { dataRoleUrl } from "#core/functions/data-role-url.function";
import { dataSecretNames } from "#core/functions/data-secret-names.function";
import { DatabaseProvisioner } from "#core/ports/database-provisioner.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { DatabaseRef } from "#core/types/database-ref.type";
import type { DatabaseSpec } from "#core/types/database-spec.type";
import type { DatabaseState } from "#core/types/database-state.type";
import type { LiveRole } from "#core/types/live-role.type";
import type { DeletionConfirmation } from "#core/types/deletion-confirmation.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { ExtensionSpec } from "#core/types/extension-spec.type";
import type { GrantSpec } from "#core/types/grant-spec.type";
import type { RoleRef } from "#core/types/role-ref.type";
import type { RoleSpec } from "#core/types/role-spec.type";
import type { RotationRecord } from "#core/types/rotation-record.type";
import type { SchemaSpec } from "#core/types/schema-spec.type";
import type { VaultTarget } from "#core/types/vault-target.type";

/** How fresh a drop's final backup must be (the same hour the `postgres` driver demands). */
const FINAL_BACKUP_MS = 60 * 60 * 1000;

/** One database as the memory cluster holds it; the mutable twin of `DatabaseState`. */
interface HeldDatabase {
  owner: string;
  connectionLimit: number;
  collate: string;
  ctype: string;
  comment: string;
  publicConnectRevoked: boolean;
  schemas: Map<string, string>;
  extensions: Map<string, { version: string; schema: string }>;
  grants: Set<string>;
  archived: boolean;
}

/** One role as the memory cluster holds it (roles are cluster-wide, as in Postgres). */
interface HeldRole {
  login: boolean;
  connectionLimit: number;
  /** Per-database settings: database name, then parameter name. */
  settings: Map<string, Record<string, string>>;
  memberOf: Set<string>;
  managed: boolean;
  hasPassword: boolean;
  rotatedAt?: string;
}

/** When an alternate last got a password (ms), 0 when unknown, -1 when it has none: the smaller rotates next. */
function ageOf(entry: Pick<HeldRole, "hasPassword" | "rotatedAt">): number {
  return entry.hasPassword ? Date.parse(entry.rotatedAt ?? "") || 0 : -1;
}

/** An outcome from the steps taken (`unchanged` when none). */
function outcome(steps: readonly string[], created = false): EnsureOutcome {
  return { status: created ? "created" : steps.length > 0 ? "altered" : "unchanged", steps };
}

/**
 * A Figentra Data cluster in memory.
 *
 * @example
 * const provisioner = new MemoryDatabaseProvisionerDriver({ now: () => new Date("2026-12-08T00:00:00Z") });
 * await applyData(declared, await readDataLive(declared, { provisioner }), { provisioner, vault });
 * provisioner.statements; // ["CREATE DATABASE pay_main_production", …]
 */
export class MemoryDatabaseProvisionerDriver extends Driver(DatabaseProvisioner) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** Databases by live name. */
  readonly databases = new Map<string, HeldDatabase>();

  /** Roles by name. */
  readonly roles = new Map<string, HeldRole>();

  /** Every step taken, in order, as the `postgres` driver would name its statements; never a value. */
  readonly statements: string[] = [];

  /** The clock; a test fixes it. */
  readonly now: () => Date;

  /** A new password; a test may fix it (the value is only ever handed to the vault). */
  readonly newPassword: () => string;

  /**
   * @param options.now - the clock.
   * @param options.newPassword - the password generator (32 random bytes, base64url, by default).
   */
  constructor(options: { readonly now?: () => Date; readonly newPassword?: () => string } = {}) {
    super();
    this.now = options.now ?? (() => new Date());
    this.newPassword = options.newPassword ?? (() => randomBytes(32).toString("base64url"));
  }

  /** Creates the database, or aligns its owner, connection limit and lock-down. */
  override async ensureDatabase(spec: DatabaseSpec): Promise<EnsureOutcome> {
    const found = this.databases.get(spec.database);
    if (found === undefined) {
      this.ensureGroup(spec.owner);
      this.databases.set(spec.database, {
        owner: spec.owner,
        connectionLimit: spec.connectionLimit,
        collate: spec.locale.collate,
        ctype: spec.locale.ctype,
        comment: spec.comment,
        publicConnectRevoked: true,
        schemas: new Map(),
        extensions: new Map(),
        grants: new Set(),
        archived: false,
      });
      return outcome(
        this.take([
          `CREATE DATABASE ${spec.database}`,
          `REVOKE CONNECT ON DATABASE ${spec.database} FROM PUBLIC`,
        ]),
        true,
      );
    }
    if (!isDataManaged(found.comment))
      throw new RunwayUnresolvedError(
        `database ${spec.database} exists with another owner's comment: Runway does not adopt it`,
      );
    const steps: string[] = [];
    if (found.owner !== spec.owner) {
      this.ensureGroup(spec.owner);
      found.owner = spec.owner;
      steps.push(`ALTER DATABASE ${spec.database} OWNER TO ${spec.owner}`);
    }
    if (found.connectionLimit !== spec.connectionLimit) {
      found.connectionLimit = spec.connectionLimit;
      steps.push(`ALTER DATABASE ${spec.database} CONNECTION LIMIT ${spec.connectionLimit}`);
    }
    if (!found.publicConnectRevoked) {
      found.publicConnectRevoked = true;
      steps.push(`REVOKE CONNECT ON DATABASE ${spec.database} FROM PUBLIC`);
    }
    return outcome(this.take(steps));
  }

  /** Creates the schema owned by the owner role, or hands it to the owner. */
  override async ensureSchema(spec: SchemaSpec): Promise<EnsureOutcome> {
    const database = this.held(spec.database, `schema ${spec.schema}`);
    const owner = database.schemas.get(spec.schema);
    if (owner === spec.owner) return outcome([]);
    database.schemas.set(spec.schema, spec.owner);
    return owner === undefined
      ? outcome(this.take([`CREATE SCHEMA ${spec.schema} AUTHORIZATION ${spec.owner}`]), true)
      : outcome(this.take([`ALTER SCHEMA ${spec.schema} OWNER TO ${spec.owner}`]));
  }

  /** Creates the group and its alternates, or aligns their limits, settings and memberships. */
  override async ensureRole(spec: RoleSpec): Promise<EnsureOutcome> {
    const steps: string[] = [];
    const group = this.roles.get(spec.role);
    if (group !== undefined && !group.managed)
      throw new RunwayUnresolvedError(
        `role ${spec.role} exists with another owner's comment: Runway does not adopt it`,
      );
    const created = this.ensureGroup(spec.role);
    if (created) steps.push(`CREATE ROLE ${spec.role} NOLOGIN`);
    for (const alternate of spec.alternates) {
      let role = this.roles.get(alternate);
      if (role === undefined) {
        role = {
          login: false,
          connectionLimit: spec.connectionLimit,
          settings: new Map(),
          memberOf: new Set([spec.role]),
          managed: true,
          hasPassword: false,
        };
        this.roles.set(alternate, role);
        steps.push(`CREATE ROLE ${alternate} NOLOGIN IN ROLE ${spec.role}`);
      } else if (!role.managed) {
        throw new RunwayUnresolvedError(
          `role ${alternate} exists with another owner's comment: Runway does not adopt it`,
        );
      }
      if (role.connectionLimit !== spec.connectionLimit) {
        role.connectionLimit = spec.connectionLimit;
        steps.push(`ALTER ROLE ${alternate} CONNECTION LIMIT ${spec.connectionLimit}`);
      }
      if (!role.memberOf.has(spec.role)) {
        role.memberOf.add(spec.role);
        steps.push(`GRANT ${spec.role} TO ${alternate}`);
      }
      const settings = role.settings.get(spec.database) ?? {};
      for (const [name, value] of Object.entries(spec.settings))
        if (settings[name] !== value) {
          settings[name] = value;
          steps.push(`ALTER ROLE ${alternate} IN DATABASE ${spec.database} SET ${name}`);
        }
      role.settings.set(spec.database, settings);
      if (!spec.enabled && role.login) {
        role.login = false;
        steps.push(`ALTER ROLE ${alternate} NOLOGIN`);
      }
    }
    return outcome(this.take(steps), created);
  }

  /** Sets the database's tokens to exactly the declared ones for its own roles; others' tokens are left alone. */
  override async grant(spec: GrantSpec): Promise<EnsureOutcome> {
    const database = this.held(spec.database, "grant");
    const wanted = new Set(dataGrantTokens(spec));
    const prefix = `${spec.database}_`;
    const steps: string[] = [];
    for (const token of database.grants)
      if (token.split(":")[1]?.startsWith(prefix) === true && !wanted.has(token)) {
        database.grants.delete(token);
        steps.push(`REVOKE ${token}`);
      }
    for (const token of wanted)
      if (!database.grants.has(token)) {
        database.grants.add(token);
        steps.push(`GRANT ${token}`);
      }
    return outcome(this.take(steps));
  }

  /** Refuses a name outside `allowlist`, then creates or updates the extension. */
  override async ensureExtension(
    spec: ExtensionSpec,
    allowlist: readonly string[],
  ): Promise<EnsureOutcome> {
    // The allowlist check runs first, before anything is touched (ADR 0544 decision 10).
    const allowed = assertExtensionAllowed(spec.name, allowlist);
    const pinned = spec.version ?? allowed;
    const database = this.held(spec.database, `extension ${spec.name}`);
    const found = database.extensions.get(spec.name);
    if (found === undefined) {
      database.extensions.set(spec.name, { version: pinned ?? "default", schema: spec.schema });
      return outcome(this.take([`CREATE EXTENSION ${spec.name} SCHEMA ${spec.schema}`]), true);
    }
    if (pinned !== undefined && found.version !== pinned) {
      found.version = pinned;
      return outcome(this.take([`ALTER EXTENSION ${spec.name} UPDATE TO ${pinned}`]));
    }
    return outcome([]);
  }

  /** A new password on the inactive alternate, enabled, written to the vault; answers names and times only. */
  override async rotateCredentials(
    role: RoleRef,
    target: VaultTarget,
    vault: VaultWriter,
  ): Promise<RotationRecord> {
    const a = this.roles.get(`${role.role}_a`);
    const b = this.roles.get(`${role.role}_b`);
    if (a === undefined || b === undefined)
      throw new RunwayUnresolvedError(
        `role ${role.role}: its alternates do not exist yet; apply before rotating`,
      );
    // The same choice as the `postgres` driver: one without a password first, else the one rotated longer ago.
    const next: "a" | "b" = ageOf(a) <= ageOf(b) ? "a" : "b";
    const chosen = next === "a" ? a : b;
    const other = next === "a" ? b : a;
    const user = `${role.role}_${next}`;
    const at = this.now();
    const password = this.newPassword();
    chosen.login = true;
    chosen.hasPassword = true;
    chosen.rotatedAt = at.toISOString();
    this.take([`ALTER ROLE ${user} WITH LOGIN PASSWORD (verifier)`]);
    const names = dataSecretNames(role.resource, role.kind);
    const path = `${target.project}/${target.environment}:${target.path.replace(/\/$/, "")}/${role.kind}`;
    const url = dataRoleUrl(role, user, password);
    await vault.write(path, names.user, user);
    await vault.write(path, names.password, password);
    await vault.write(path, names.url, url);
    for (const alias of names.aliases) await vault.write(path, alias, url);
    const grace = DATA_DEFAULTS.database.rotationGraceHours * 3_600_000;
    return {
      role: role.role,
      vaultPath: path,
      names: [names.user, names.password, names.url, ...names.aliases],
      active: next,
      replaced: other.hasPassword ? (next === "a" ? "b" : "a") : null,
      rotatedAt: at.toISOString(),
      retireAfter: new Date(at.getTime() + grace).toISOString(),
    };
  }

  /** `NOLOGIN` on the alternate a rotation replaced. */
  override async retireCredentials(role: RoleRef, alternate: "a" | "b"): Promise<EnsureOutcome> {
    const user = `${role.role}_${alternate}`;
    const found = this.roles.get(user);
    if (found === undefined || !found.login) return outcome([]);
    found.login = false;
    return outcome(this.take([`ALTER ROLE ${user} NOLOGIN`]));
  }

  /** The held state of one database, in the shape the `postgres` driver reads from the catalogs. */
  override async describe(database: DatabaseRef): Promise<DatabaseState> {
    const found = this.databases.get(database.database);
    if (found === undefined)
      return { exists: false, schemas: [], roles: [], extensions: [], grants: [] };
    const prefix = `${database.database}_`;
    const roles: LiveRole[] = [...this.roles.entries()]
      .filter(([name]) => name.startsWith(prefix))
      .map(([name, role]) => ({
        name,
        login: role.login,
        connectionLimit: role.connectionLimit,
        settings: { ...role.settings.get(database.database) },
        // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
        memberOf: [...role.memberOf].sort(),
        managed: role.managed,
        hasPassword: role.hasPassword,
        ...(role.rotatedAt === undefined ? {} : { rotatedAt: role.rotatedAt }),
      }))
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort((left, right) => left.name.localeCompare(right.name));
    return {
      exists: true,
      owner: found.owner,
      connectionLimit: found.connectionLimit,
      collate: found.collate,
      ctype: found.ctype,
      comment: found.comment,
      publicConnectRevoked: found.publicConnectRevoked,
      schemas: [...found.schemas.entries()].map(([name, owner]) => ({ name, owner })),
      roles,
      extensions: [...found.extensions.entries()].map(([name, entry]) => ({ name, ...entry })),
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      grants: [...found.grants].sort(),
      connections: 0,
    };
  }

  /** Revokes `CONNECT` from the database's roles and disables their logins. */
  override async archiveDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    this.guard(database, confirm, false);
    const found = this.held(database.database, "archive");
    const steps: string[] = [];
    for (const token of found.grants)
      if (token.startsWith("connect:")) {
        found.grants.delete(token);
        steps.push(`REVOKE ${token}`);
      }
    for (const [name, role] of this.roles)
      if (name.startsWith(`${database.database}_`) && role.login && role.managed) {
        role.login = false;
        steps.push(`ALTER ROLE ${name} NOLOGIN`);
      }
    found.archived = true;
    return outcome(this.take(steps));
  }

  /** Drops the database and every role of its own. */
  override async dropDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    this.guard(database, confirm, true);
    const steps: string[] = [];
    if (this.databases.delete(database.database)) steps.push(`DROP DATABASE ${database.database}`);
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    for (const name of [...this.roles.keys()].sort())
      if (name.startsWith(`${database.database}_`) && this.roles.get(name)?.managed === true) {
        this.roles.delete(name);
        steps.push(`DROP ROLE ${name}`);
      }
    return outcome(this.take(steps));
  }

  /** Records `steps` and answers them. */
  private take(steps: string[]): string[] {
    this.statements.push(...steps);
    return steps;
  }

  /** The held database, or a refusal naming the step that needs it. */
  private held(name: string, what: string): HeldDatabase {
    const found = this.databases.get(name);
    if (found === undefined)
      throw new RunwayUnresolvedError(`${what}: database ${name} does not exist; apply it first`);
    return found;
  }

  /** The no-login owner group, created on first use. */
  private ensureGroup(name: string): boolean {
    if (this.roles.has(name)) return false;
    this.roles.set(name, {
      login: false,
      connectionLimit: -1,
      settings: new Map(),
      memberOf: new Set(),
      managed: true,
      hasPassword: false,
    });
    return true;
  }

  /** The checks archive and drop share: protection off, the live name repeated, and (drop) a fresh final backup. */
  private guard(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
    drop: boolean,
  ): void {
    const what = drop ? "drop" : "archive";
    if (database.deletionProtection)
      throw new RunwayUnresolvedError(
        `${what} ${database.database} refused: deletionProtection is on in the declaration`,
      );
    if (confirm.name !== database.database)
      throw new RunwayUnresolvedError(
        `${what} ${database.database} refused: --confirm must repeat the live database name`,
      );
    if (!drop) return;
    const at = Date.parse(confirm.finalBackupAt ?? "");
    if (
      confirm.finalBackupId === undefined ||
      Number.isNaN(at) ||
      this.now().getTime() - at > FINAL_BACKUP_MS
    )
      throw new RunwayUnresolvedError(
        `drop ${database.database} refused: --final-backup must name a backup taken within the hour`,
      );
  }
}
