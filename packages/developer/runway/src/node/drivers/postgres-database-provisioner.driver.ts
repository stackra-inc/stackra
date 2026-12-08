/**
 * Stackra file contract:
 * Purpose: `PostgresDatabaseProvisionerDriver`, the `postgres` driver of the `DatabaseProvisioner` port (ADR 0544
 *          Contract): every method in plain SQL as the cluster's admin role, for any Postgres the admin role can reach
 *          (and the SQL half of the `pigsty` driver). It creates or aligns the database (owner, connection limit,
 *          locale at creation, `managed-by` comment, `CONNECT` revoked from `PUBLIC`), its schemas, its extensions
 *          (allowlist first), each role group and its two login alternates (limits, per-database timeouts and
 *          `search_path`, no elevated attribute), the grants, memberships and default privileges each `DataRoleKind`
 *          implies, rotation (a new password's SCRAM verifier on the inactive alternate, the password to the vault),
 *          retirement, the live description for plan and drift, and the guarded archive and drop.
 * Boundary: all SQL goes through the injected `SqlConnector` (psql by default, a fake in tests); names pass through
 *           `quoteIdent`, values through `quoteLiteral`. The password is generated here, set only as its verifier, and
 *           handed to the `VaultWriter` blind: it is never returned, logged or put in an error. It never touches an
 *           object without Runway's `managed-by` comment, except to adopt a login alternate Pigsty created without one;
 *           a database or group with someone else's comment is refused. Revokes, archive and drop reach only the
 *           database's own roles (`isDataRoleOf`: `<db>_owner`, `<db>_<kind>`, `<db>_<kind>_a|b`, never another
 *           database whose name merely starts with `<db>_`), never an object's owner. Archive and drop refuse under deletion protection, without the
 *           confirmation of the live name, and (drop) without a final backup taken within the hour. No statement
 *           grants `SUPERUSER`, `CREATEROLE`, `CREATEDB`, `REPLICATION` or `BYPASSRLS`, or Pigsty's `dbrole_*`.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 6, 7, 8, 9, 10; Contract; proposed, STA-3616); ADR 0541 (row-level
 *                     security binds every app role); ADR 0173.
 */
import { Driver } from "@stackra/container";

import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { assertExtensionAllowed } from "#core/functions/assert-extension-allowed.function";
import { dataGrantTokens } from "#core/functions/data-grant-tokens.function";
import { dataManagedComment } from "#core/functions/data-managed-comment.function";
import { isDataManaged } from "#core/functions/is-data-managed.function";
import { isDataRoleOf } from "#core/functions/is-data-role-of.function";
import { dataRoleUrl } from "#core/functions/data-role-url.function";
import { dataSecretNames } from "#core/functions/data-secret-names.function";
import { quoteIdent } from "#core/functions/quote-ident.function";
import { quoteLiteral } from "#core/functions/quote-literal.function";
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
import type { DataRoleRef } from "#core/types/data-role-ref.type";
import type { RoleSpec } from "#core/types/role-spec.type";
import type { RotationRecord } from "#core/types/rotation-record.type";
import type { SchemaSpec } from "#core/types/schema-spec.type";
import type { VaultTarget } from "#core/types/vault-target.type";
import { scramVerifier } from "#node/functions/scram-verifier.function";
import { newDataPassword } from "#node/functions/new-data-password.function";
import type { SqlSession } from "#node/types/sql-session.type";
import type { SqlConnector } from "#node/types/sql-connector.type";

/** The maintenance database every cluster has. */
const MAINTENANCE = "postgres";

/** How fresh a drop's final backup must be. */
const FINAL_BACKUP_MS = 60 * 60 * 1000;

/** The marker a rotation appends to a role's comment. */
const ROTATED = "; rotated ";

/** The role attributes no Runway role may hold. */
const DEMOTE = "NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS";

/** Default privileges per kind: object type (`r` tables, `S` sequences, `f` functions) and its privileges, sorted. */
const DEFAULTS: Readonly<Partial<Record<DataRoleKind, Readonly<Record<"r" | "S" | "f", string>>>>> =
  {
    [DataRoleKind.App]: {
      r: "DELETE,INSERT,SELECT,UPDATE",
      S: "SELECT,UPDATE,USAGE",
      f: "EXECUTE",
    },
    [DataRoleKind.Ro]: { r: "SELECT", S: "SELECT", f: "" },
    [DataRoleKind.Analytics]: { r: "SELECT", S: "SELECT", f: "" },
  };

/** The SQL keyword of each default-privilege object type. */
const OBJECTS = { r: "TABLES", S: "SEQUENCES", f: "FUNCTIONS" } as const;

/** A row value as text, or undefined. */
const text = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

/** When an alternate last got a password (ms), 0 when unknown, -1 when it has none: the smaller rotates next. */
function ageOf(entry: Pick<LiveRole, "hasPassword" | "rotatedAt">): number {
  return entry.hasPassword ? Date.parse(entry.rotatedAt ?? "") || 0 : -1;
}

/** Drop order: login alternates first, then groups, the owner last. */
function dropRank(name: string): number {
  return /_[ab]$/.test(name) ? 0 : name.endsWith("_owner") ? 2 : 1;
}

/** An outcome from the statements run (`unchanged` when none). */
function outcome(steps: readonly string[], created = false): EnsureOutcome {
  return { status: created ? "created" : steps.length > 0 ? "altered" : "unchanged", steps };
}

/** The short form of a statement for an outcome: its leading words and object, never a value. */
function stepOf(statement: string): string {
  return statement
    .replace(/\s+PASSWORD\s+'[^']*'/i, " PASSWORD (verifier)")
    .replace(/\s+IS\s+'[^']*'$/i, "");
}

/** A setting's SQL value: `search_path` is a list of names, everything else a literal. */
function settingValue(name: string, value: string): string {
  if (name !== "search_path") return quoteLiteral(value);
  return value
    .split(",")
    .map((part) => quoteIdent(part.trim()))
    .join(", ");
}

/** The `<name>=<value>` form `pg_db_role_setting` stores a setting in. */
function storedSetting(name: string, value: string): string {
  return name === "search_path"
    ? `${name}=${value
        .split(",")
        .map((part) => part.trim())
        .join(", ")}`
    : `${name}=${value}`;
}

/**
 * Figentra Data's provisioner over SQL.
 *
 * @example
 * const provisioner = Object.assign(new PostgresDatabaseProvisionerDriver(), { connect: psqlConnector(adminUrl) });
 * await provisioner.ensureDatabase(specs.database);
 */
export class PostgresDatabaseProvisionerDriver extends Driver(DatabaseProvisioner) {
  /** The driver's name. */
  readonly driver: string = "postgres";

  /** Opens an admin session on one database (`psqlConnector(adminUrl)`); set before any call, a fake in tests. */
  connect: SqlConnector = () => {
    throw new RunwayUnresolvedError("the postgres provisioner has no admin connection");
  };

  /** The clock; a test fixes it. */
  now: () => Date = () => new Date();

  /** A new password (`newDataPassword`); a test fixes it. */
  newPassword: () => string = newDataPassword;

  /** Open sessions by database. */
  private readonly sessions = new Map<string, Promise<SqlSession>>();

  /** Creates the database, or aligns its owner, connection limit, comment and lock-down. */
  override async ensureDatabase(spec: DatabaseSpec): Promise<EnsureOutcome> {
    const name = spec.database;
    const steps: string[] = [];
    const [ownerRow] = await (
      await this.session(MAINTENANCE)
    ).query(`SELECT rolname FROM pg_roles WHERE rolname = ${quoteLiteral(spec.owner)}`);
    if (ownerRow === undefined)
      steps.push(
        ...(await this.run(MAINTENANCE, [
          `CREATE ROLE ${quoteIdent(spec.owner)} NOLOGIN`,
          `COMMENT ON ROLE ${quoteIdent(spec.owner)} IS ${quoteLiteral(spec.comment)}`,
        ])),
      );
    const row = await this.databaseRow(name);
    if (row === undefined) {
      const locale =
        spec.locale.provider === "icu"
          ? `LOCALE_PROVIDER icu ICU_LOCALE ${quoteLiteral(spec.locale.icuLocale ?? "")} `
          : "";
      steps.push(
        ...(await this.run(MAINTENANCE, [
          `CREATE DATABASE ${quoteIdent(name)} OWNER ${quoteIdent(spec.owner)} TEMPLATE template0 ENCODING 'UTF8' ${locale}LC_COLLATE ${quoteLiteral(spec.locale.collate)} LC_CTYPE ${quoteLiteral(spec.locale.ctype)} CONNECTION LIMIT ${spec.connectionLimit}`,
          `COMMENT ON DATABASE ${quoteIdent(name)} IS ${quoteLiteral(spec.comment)}`,
          `REVOKE CONNECT, TEMPORARY ON DATABASE ${quoteIdent(name)} FROM PUBLIC`,
        ])),
      );
      steps.push(...(await this.run(name, ["REVOKE ALL ON SCHEMA public FROM PUBLIC"])));
      return outcome(steps, true);
    }
    const comment = text(row["comment"]);
    if (!isDataManaged(comment))
      throw new RunwayUnresolvedError(
        `database ${name} exists without Runway's managed-by comment: Runway does not adopt a database it did not create`,
      );
    if (row["collate"] !== spec.locale.collate || row["ctype"] !== spec.locale.ctype)
      throw new RunwayUnresolvedError(
        `database ${name}: its locale is fixed at creation; follow "Replacing a database" in the runway data docs`,
      );
    const statements: string[] = [];
    if (row["owner"] !== spec.owner)
      statements.push(`ALTER DATABASE ${quoteIdent(name)} OWNER TO ${quoteIdent(spec.owner)}`);
    if (Number(row["connlimit"]) !== spec.connectionLimit)
      statements.push(
        `ALTER DATABASE ${quoteIdent(name)} CONNECTION LIMIT ${spec.connectionLimit}`,
      );
    if (comment !== spec.comment)
      statements.push(`COMMENT ON DATABASE ${quoteIdent(name)} IS ${quoteLiteral(spec.comment)}`);
    if (row["public_connect"] === true)
      statements.push(`REVOKE CONNECT, TEMPORARY ON DATABASE ${quoteIdent(name)} FROM PUBLIC`);
    steps.push(...(await this.run(MAINTENANCE, statements)));
    return outcome(steps, ownerRow === undefined);
  }

  /** Creates the schema owned by the owner role, or hands it to the owner. */
  override async ensureSchema(spec: SchemaSpec): Promise<EnsureOutcome> {
    const [row] = await (
      await this.session(spec.database)
    ).query(
      `SELECT pg_get_userbyid(n.nspowner) AS owner FROM pg_namespace n WHERE n.nspname = ${quoteLiteral(spec.schema)}`,
    );
    if (row === undefined)
      return outcome(
        await this.run(spec.database, [
          `CREATE SCHEMA ${quoteIdent(spec.schema)} AUTHORIZATION ${quoteIdent(spec.owner)}`,
        ]),
        true,
      );
    return outcome(
      row["owner"] === spec.owner
        ? []
        : await this.run(spec.database, [
            `ALTER SCHEMA ${quoteIdent(spec.schema)} OWNER TO ${quoteIdent(spec.owner)}`,
          ]),
    );
  }

  /** Creates the group and its alternates, or aligns their limits, settings, membership and attributes. */
  override async ensureRole(spec: RoleSpec): Promise<EnsureOutcome> {
    const live = await this.liveRoles(spec.database);
    const find = (name: string) =>
      live.find((role) => role.name === name) as
        | (LiveRole & { elevated?: boolean; comment?: string })
        | undefined;
    const comment = dataManagedComment(spec.resource, spec.environment);
    const statements: string[] = [];
    let created = false;

    const group = find(spec.role);
    if (group === undefined) {
      created = true;
      statements.push(
        `CREATE ROLE ${quoteIdent(spec.role)} NOLOGIN`,
        `COMMENT ON ROLE ${quoteIdent(spec.role)} IS ${quoteLiteral(comment)}`,
      );
    } else {
      if (group.comment !== undefined && !group.managed)
        throw new RunwayUnresolvedError(
          `role ${spec.role} exists with another owner's comment: Runway does not adopt it`,
        );
      if (group.comment === undefined)
        statements.push(`COMMENT ON ROLE ${quoteIdent(spec.role)} IS ${quoteLiteral(comment)}`);
      if (group.elevated === true) statements.push(`ALTER ROLE ${quoteIdent(spec.role)} ${DEMOTE}`);
      if (group.login) statements.push(`ALTER ROLE ${quoteIdent(spec.role)} NOLOGIN`);
    }

    for (const alternate of spec.alternates) {
      const found = find(alternate);
      if (found === undefined) {
        created = true;
        statements.push(
          `CREATE ROLE ${quoteIdent(alternate)} ${spec.enabled ? "LOGIN" : "NOLOGIN"} CONNECTION LIMIT ${spec.connectionLimit} IN ROLE ${quoteIdent(spec.role)}`,
          `COMMENT ON ROLE ${quoteIdent(alternate)} IS ${quoteLiteral(comment)}`,
        );
      } else {
        if (found.comment !== undefined && !found.managed)
          throw new RunwayUnresolvedError(
            `role ${alternate} exists with another owner's comment: Runway does not adopt it`,
          );
        // Pigsty creates the alternates from the inventory without a comment: adopt them.
        if (found.comment === undefined)
          statements.push(`COMMENT ON ROLE ${quoteIdent(alternate)} IS ${quoteLiteral(comment)}`);
        if (found.elevated === true)
          statements.push(`ALTER ROLE ${quoteIdent(alternate)} ${DEMOTE}`);
        if (found.connectionLimit !== spec.connectionLimit)
          statements.push(
            `ALTER ROLE ${quoteIdent(alternate)} CONNECTION LIMIT ${spec.connectionLimit}`,
          );
        if (!found.memberOf.includes(spec.role))
          statements.push(`GRANT ${quoteIdent(spec.role)} TO ${quoteIdent(alternate)}`);
        if (!spec.enabled && found.login)
          statements.push(`ALTER ROLE ${quoteIdent(alternate)} NOLOGIN`);
      }
      for (const [name, value] of Object.entries(spec.settings)) {
        const stored = storedSetting(name, value);
        if (found !== undefined && `${name}=${found.settings[name] ?? ""}` === stored) continue;
        statements.push(
          `ALTER ROLE ${quoteIdent(alternate)} IN DATABASE ${quoteIdent(spec.database)} SET ${name} = ${settingValue(name, value)}`,
        );
      }
    }
    return outcome(await this.run(MAINTENANCE, statements), created);
  }

  /** Declared privileges, default privileges and lock-down; revokes undeclared ones on the database's roles only. */
  override async grant(spec: GrantSpec): Promise<EnsureOutcome> {
    const db = spec.database;
    const wanted = new Set(dataGrantTokens(spec));
    const held = new Set(await this.liveTokens(db, true));
    const admin: string[] = [];
    const inside: string[] = [];
    const statement = (token: string, give: boolean): void => {
      const [kind, role = "", target = ""] = token.split(":");
      if (kind === "connect")
        admin.push(
          give
            ? `GRANT CONNECT ON DATABASE ${quoteIdent(db)} TO ${quoteIdent(role)}`
            : `REVOKE CONNECT ON DATABASE ${quoteIdent(db)} FROM ${quoteIdent(role)}`,
        );
      else if (kind === "member")
        admin.push(
          give
            ? `GRANT ${quoteIdent(target)} TO ${quoteIdent(role)}`
            : `REVOKE ${quoteIdent(target)} FROM ${quoteIdent(role)}`,
        );
      else if (kind === "usage")
        inside.push(
          give
            ? `GRANT USAGE ON SCHEMA ${quoteIdent(target)} TO ${quoteIdent(role)}`
            : `REVOKE USAGE ON SCHEMA ${quoteIdent(target)} FROM ${quoteIdent(role)}`,
        );
    };
    for (const token of wanted) if (!held.has(token)) statement(token, true);
    for (const token of held) if (!wanted.has(token)) statement(token, false);

    // Default privileges: the owner's future objects in each schema, per kind; existing objects when newly granted.
    const session = await this.session(db);
    const current = new Map<string, string>();
    for (const row of await session.query(
      `SELECT n.nspname AS schema, d.defaclobjtype AS type, a.grantee::regrole::text AS role,
              string_agg(a.privilege_type, ',' ORDER BY a.privilege_type) AS privs
         FROM pg_default_acl d JOIN pg_namespace n ON n.oid = d.defaclnamespace, aclexplode(d.defaclacl) a
        WHERE d.defaclrole = ${quoteLiteral(spec.owner)}::regrole AND a.grantee <> d.defaclrole
        GROUP BY 1, 2, 3`,
    ))
      current.set(
        `${String(row["role"])}:${String(row["schema"])}:${String(row["type"])}`,
        String(row["privs"]),
      );
    const desired = new Map<string, string>();
    for (const { role, kind, schemas } of spec.roles) {
      const privileges = DEFAULTS[kind];
      if (privileges === undefined) continue;
      for (const schema of schemas ?? spec.schemas)
        for (const type of ["r", "S", "f"] as const)
          if (privileges[type] !== "") desired.set(`${role}:${schema}:${type}`, privileges[type]);
    }
    for (const [key, privileges] of desired) {
      if (current.get(key) === privileges) continue;
      const [role = "", schema = "", type = "r"] = key.split(":");
      const objects = OBJECTS[type as keyof typeof OBJECTS];
      const base = `ALTER DEFAULT PRIVILEGES FOR ROLE ${quoteIdent(spec.owner)} IN SCHEMA ${quoteIdent(schema)}`;
      if (current.has(key))
        inside.push(`${base} REVOKE ALL ON ${objects} FROM ${quoteIdent(role)}`);
      inside.push(
        `${base} GRANT ${privileges.replaceAll(",", ", ")} ON ${objects} TO ${quoteIdent(role)}`,
      );
      inside.push(
        `GRANT ${privileges.replaceAll(",", ", ")} ON ALL ${objects} IN SCHEMA ${quoteIdent(schema)} TO ${quoteIdent(role)}`,
      );
    }
    for (const key of current.keys()) {
      const [role = "", schema = "", type = "r"] = key.split(":");
      if (desired.has(key) || !isDataRoleOf(db, role)) continue;
      inside.push(
        `ALTER DEFAULT PRIVILEGES FOR ROLE ${quoteIdent(spec.owner)} IN SCHEMA ${quoteIdent(schema)} REVOKE ALL ON ${OBJECTS[type as keyof typeof OBJECTS]} FROM ${quoteIdent(role)}`,
      );
    }
    // Lock-down: nothing for PUBLIC on the public schema.
    const [open] = await session.query(
      `SELECT 1 AS open FROM pg_namespace n, aclexplode(n.nspacl) a WHERE n.nspname = 'public' AND a.grantee = 0`,
    );
    if (open !== undefined) inside.push("REVOKE ALL ON SCHEMA public FROM PUBLIC");
    const steps = [...(await this.run(MAINTENANCE, admin)), ...(await this.run(db, inside))];
    return outcome(steps);
  }

  /** Refuses a name outside `allowlist`, then creates or updates the extension in its schema. */
  override async ensureExtension(
    spec: ExtensionSpec,
    allowlist: readonly string[],
  ): Promise<EnsureOutcome> {
    const pinned = assertExtensionAllowed(spec.name, allowlist);
    const version = spec.version ?? pinned;
    const [row] = await (
      await this.session(spec.database)
    ).query(
      `SELECT e.extversion AS version, n.nspname AS schema FROM pg_extension e
         JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = ${quoteLiteral(spec.name)}`,
    );
    if (row === undefined)
      return outcome(
        await this.run(spec.database, [
          `CREATE EXTENSION IF NOT EXISTS ${quoteIdent(spec.name)} WITH SCHEMA ${quoteIdent(spec.schema)}${version === undefined ? "" : ` VERSION ${quoteLiteral(version)}`}`,
        ]),
        true,
      );
    const statements: string[] = [];
    if (row["schema"] !== spec.schema)
      statements.push(
        `ALTER EXTENSION ${quoteIdent(spec.name)} SET SCHEMA ${quoteIdent(spec.schema)}`,
      );
    if (version !== undefined && row["version"] !== version)
      statements.push(
        `ALTER EXTENSION ${quoteIdent(spec.name)} UPDATE TO ${quoteLiteral(version)}`,
      );
    return outcome(await this.run(spec.database, statements));
  }

  /** Sets a new password's verifier on the inactive alternate, enables it, writes the password to the vault. */
  override async rotateCredentials(
    role: DataRoleRef,
    target: VaultTarget,
    vault: VaultWriter,
  ): Promise<RotationRecord> {
    const live = await this.liveRoles(role.database);
    const [a, b] = (["a", "b"] as const).map((suffix) =>
      live.find((entry) => entry.name === `${role.role}_${suffix}`),
    );
    if (a === undefined || b === undefined)
      throw new RunwayUnresolvedError(
        `role ${role.role}: its alternates do not exist yet; apply before rotating`,
      );
    // The next alternate: one without a password first, else the one rotated longer ago.
    const next: "a" | "b" = ageOf(a) <= ageOf(b) ? "a" : "b";
    const other = next === "a" ? b : a;
    const user = `${role.role}_${next}`;
    const at = this.now();
    const password = this.newPassword();
    await this.run(MAINTENANCE, [
      `ALTER ROLE ${quoteIdent(user)} WITH LOGIN PASSWORD ${quoteLiteral(scramVerifier(password))}`,
      `COMMENT ON ROLE ${quoteIdent(user)} IS ${quoteLiteral(`${dataManagedComment(role.resource, role.environment)}${ROTATED}${at.toISOString()}`)}`,
    ]);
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
  override async retireCredentials(
    role: DataRoleRef,
    alternate: "a" | "b",
  ): Promise<EnsureOutcome> {
    const user = `${role.role}_${alternate}`;
    const [row] = await (
      await this.session(MAINTENANCE)
    ).query(`SELECT rolcanlogin AS login FROM pg_roles WHERE rolname = ${quoteLiteral(user)}`);
    return outcome(
      row?.["login"] === true
        ? await this.run(MAINTENANCE, [`ALTER ROLE ${quoteIdent(user)} NOLOGIN`])
        : [],
    );
  }

  /** Live state of one database for plan and drift. */
  override async describe(database: DatabaseRef): Promise<DatabaseState> {
    const name = database.database;
    const row = await this.databaseRow(name);
    const roles = (await this.liveRoles(name)).map(
      ({
        name: role,
        login,
        connectionLimit,
        settings,
        memberOf,
        managed,
        hasPassword,
        rotatedAt,
      }) => ({
        name: role,
        login,
        connectionLimit,
        settings,
        memberOf,
        managed,
        hasPassword,
        ...(rotatedAt === undefined ? {} : { rotatedAt }),
      }),
    );
    if (row === undefined) return { exists: false, schemas: [], roles, extensions: [], grants: [] };
    const session = await this.session(name);
    const schemas = await session.query(
      `SELECT n.nspname AS name, pg_get_userbyid(n.nspowner) AS owner FROM pg_namespace n
        WHERE n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema' ORDER BY 1`,
    );
    const extensions = await session.query(
      `SELECT e.extname AS name, e.extversion AS version, n.nspname AS schema FROM pg_extension e
         JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname <> 'plpgsql' ORDER BY 1`,
    );
    const [connections] = await (
      await this.session(MAINTENANCE)
    ).query(
      `SELECT count(*)::int AS open FROM pg_stat_activity WHERE datname = ${quoteLiteral(name)}`,
    );
    const comment = text(row["comment"]);
    return {
      exists: true,
      owner: String(row["owner"]),
      connectionLimit: Number(row["connlimit"]),
      collate: String(row["collate"]),
      ctype: String(row["ctype"]),
      ...(comment === undefined ? {} : { comment }),
      publicConnectRevoked: row["public_connect"] !== true,
      schemas: schemas.map((entry) => ({
        name: String(entry["name"]),
        owner: String(entry["owner"]),
      })),
      roles,
      extensions: extensions.map((entry) => ({
        name: String(entry["name"]),
        version: String(entry["version"]),
        schema: String(entry["schema"]),
      })),
      grants: await this.liveTokens(name, true),
      connections: Number(connections?.["open"] ?? 0),
    };
  }

  /** Revokes `CONNECT` from the database's roles and disables their logins. */
  override async archiveDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    this.guard(database, confirm, false);
    const row = await this.databaseRow(database.database);
    if (row === undefined) return outcome([]);
    if (!isDataManaged(text(row["comment"])))
      throw new RunwayUnresolvedError(
        `archive ${database.database} refused: Runway did not create it`,
      );
    const roles = await this.liveRoles(database.database);
    const statements: string[] = [];
    for (const token of await this.liveTokens(database.database, false))
      if (token.startsWith("connect:"))
        statements.push(
          `REVOKE CONNECT ON DATABASE ${quoteIdent(database.database)} FROM ${quoteIdent(token.slice("connect:".length))}`,
        );
    for (const role of roles)
      if (role.login && role.managed)
        statements.push(`ALTER ROLE ${quoteIdent(role.name)} NOLOGIN`);
    return outcome(await this.run(MAINTENANCE, statements));
  }

  /** Drops the database, then its alternates, groups and owner. */
  override async dropDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    this.guard(database, confirm, true);
    const row = await this.databaseRow(database.database);
    if (row !== undefined && !isDataManaged(text(row["comment"])))
      throw new RunwayUnresolvedError(
        `drop ${database.database} refused: Runway did not create it`,
      );
    const roles = (await this.liveRoles(database.database)).filter((role) => role.managed);
    // Alternates before their groups, groups before the owner.
    roles.sort(
      (left, right) =>
        dropRank(left.name) - dropRank(right.name) || left.name.localeCompare(right.name),
    );
    const statements = [
      ...(row === undefined ? [] : [`DROP DATABASE ${quoteIdent(database.database)} WITH (FORCE)`]),
      ...roles.map((role) => `DROP ROLE IF EXISTS ${quoteIdent(role.name)}`),
    ];
    return outcome(await this.run(MAINTENANCE, statements));
  }

  /** The session on `database`, opened once. */
  private session(database: string): Promise<SqlSession> {
    let found = this.sessions.get(database);
    if (found === undefined) {
      found = this.connect(database);
      this.sessions.set(database, found);
    }
    return found;
  }

  /** Runs `statements` on `database` and answers their short forms. */
  private async run(database: string, statements: readonly string[]): Promise<string[]> {
    if (statements.length === 0) return [];
    await (await this.session(database)).run(statements);
    return statements.map(stepOf);
  }

  /** The database row, or undefined. */
  private async databaseRow(name: string): Promise<Record<string, unknown> | undefined> {
    const [row] = await (
      await this.session(MAINTENANCE)
    ).query(
      `SELECT d.datname AS name, pg_get_userbyid(d.datdba) AS owner, d.datconnlimit AS connlimit,
              d.datcollate AS collate, d.datctype AS ctype, shobj_description(d.oid, 'pg_database') AS comment,
              EXISTS (SELECT 1 FROM aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
                      WHERE a.grantee = 0 AND a.privilege_type = 'CONNECT') AS public_connect
         FROM pg_database d WHERE d.datname = ${quoteLiteral(name)}`,
    );
    return row;
  }

  /**
   * The live roles of `database` (`isDataRoleOf`), with this database's settings. SQL narrows by the `<db>_` prefix;
   * the exact shape check then drops another database's roles whose live name starts with this one's.
   */
  private async liveRoles(database: string): Promise<LiveRole[]> {
    const prefix = `${database}_`;
    const rows = await (
      await this.session(MAINTENANCE)
    ).query(
      `SELECT r.rolname AS name, r.rolcanlogin AS login, r.rolconnlimit AS connlimit,
              (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls) AS elevated,
              (a.rolpassword IS NOT NULL) AS has_password, shobj_description(r.oid, 'pg_authid') AS comment,
              coalesce((SELECT array_agg(g.rolname ORDER BY g.rolname) FROM pg_auth_members m
                         JOIN pg_roles g ON g.oid = m.roleid WHERE m.member = r.oid), '{}') AS member_of,
              coalesce((SELECT s.setconfig FROM pg_db_role_setting s JOIN pg_database d ON d.oid = s.setdatabase
                         WHERE s.setrole = r.oid AND d.datname = ${quoteLiteral(database)}), '{}') AS config
         FROM pg_roles r JOIN pg_authid a ON a.oid = r.oid
        WHERE starts_with(r.rolname, ${quoteLiteral(prefix)})
        ORDER BY r.rolname`,
    );
    return rows
      .filter((row) => isDataRoleOf(database, String(row["name"])))
      .map((row) => {
        const comment = text(row["comment"]);
        const settings: Record<string, string> = {};
        for (const entry of Array.isArray(row["config"]) ? (row["config"] as unknown[]) : []) {
          const [name, ...value] = String(entry).split("=");
          if (name !== undefined && name !== "") settings[name] = value.join("=");
        }
        const rotatedAt =
          comment?.includes(ROTATED) === true ? comment.split(ROTATED)[1] : undefined;
        return {
          name: String(row["name"]),
          login: row["login"] === true,
          connectionLimit: Number(row["connlimit"]),
          settings,
          memberOf: Array.isArray(row["member_of"])
            ? (row["member_of"] as unknown[]).map(String)
            : [],
          managed: isDataManaged(comment),
          hasPassword: row["has_password"] === true,
          ...(rotatedAt === undefined ? {} : { rotatedAt }),
          ...(row["elevated"] === true ? { elevated: true } : {}),
          ...(comment === undefined ? {} : { comment }),
        } as LiveRole;
      });
  }

  /**
   * The grant tokens held on `database` by its own roles (see `dataGrantTokens`): `CONNECT` on the database, `USAGE` on
   * its schemas and memberships between its groups. An object owner's own privileges and an alternate's membership of
   * its group are not tokens, so they are never revoked.
   */
  private async liveTokens(database: string, exists: boolean): Promise<string[]> {
    const prefix = `${database}_`;
    const own = (role: string): boolean => isDataRoleOf(database, role);
    const tokens: string[] = [];
    const admin = await this.session(MAINTENANCE);
    for (const row of await admin.query(
      `SELECT a.grantee::regrole::text AS role FROM pg_database d, aclexplode(d.datacl) a
        WHERE d.datname = ${quoteLiteral(database)} AND a.privilege_type = 'CONNECT' AND a.grantee <> 0
          AND a.grantee <> d.datdba`,
    ))
      if (own(String(row["role"]))) tokens.push(`connect:${String(row["role"])}`);
    for (const row of await admin.query(
      `SELECT m.member::regrole::text AS role, m.roleid::regrole::text AS grp FROM pg_auth_members m
        WHERE starts_with(m.roleid::regrole::text, ${quoteLiteral(prefix)})`,
    )) {
      const role = String(row["role"]);
      const group = String(row["grp"]);
      if (own(role) && own(group) && role !== `${group}_a` && role !== `${group}_b`)
        tokens.push(`member:${role}:${group}`);
    }
    if (exists)
      for (const row of await (
        await this.session(database)
      ).query(
        `SELECT n.nspname AS schema, a.grantee::regrole::text AS role FROM pg_namespace n, aclexplode(n.nspacl) a
          WHERE a.privilege_type = 'USAGE' AND a.grantee <> 0 AND a.grantee <> n.nspowner
            AND n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'`,
      ))
        if (own(String(row["role"])))
          tokens.push(`usage:${String(row["role"])}:${String(row["schema"])}`);
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    return tokens.sort();
  }

  /** Refuses a destructive call under protection or without the confirmation (and, for drop, a fresh backup). */
  private guard(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
    drop: boolean,
  ): void {
    const what = drop ? "drop" : "archive";
    if (database.deletionProtection)
      throw new RunwayUnresolvedError(
        `${what} ${database.database} refused: deletionProtection is on; set it false in the committed declaration first`,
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
