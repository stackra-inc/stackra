/**
 * Stackra file contract:
 * Purpose: `databaseRolesSqlOf(databases)`, the roles SQL of the Compose target (loop 1 step 10, plan item A3: Runway
 *          makes the database roles). Run once by the one-off `roles` service as the Postgres superuser, before the
 *          migrations, it makes two least-privilege login roles and one database per engine database:
 *          - the migration role (`stackra_migrator`) owns each database and its `public` schema, so it can create and
 *            change tables, and it can create no database, role or replication connection;
 *          - the app role (`stackra_app`) can connect, and read and write rows (`SELECT`, `INSERT`, `UPDATE`,
 *            `DELETE`; sequences `USAGE`, `SELECT`) on every table the migration role makes, through default
 *            privileges, and can change no table;
 *          - `PUBLIC` loses every right on each database and its `public` schema;
 *          - the packages' system-access role (`stackra_system_access`, `NOLOGIN`, `NOBYPASSRLS`, `PASSWORD NULL`) is
 *            made here, by the superuser, behind an `if not exists` guard, and the migration role may act as it
 *            (`WITH ADMIN FALSE, INHERIT FALSE, SET TRUE`): the package migrations make it the owner of their
 *            cross-tenant system functions (`ALTER FUNCTION ... OWNER TO`), which needs `SET` only (found by the real
 *            two-service app, STA-3273). The migration role has no `CREATEROLE` and no `ADMIN` on it, so it can never
 *            make a role or a login, nor give the role to one (R3b-M1); gen's Encore copy of each package migration
 *            skips the `create role` and the self-grant it would otherwise need for that;
 *          - each run refuses when any role other than the migration role holds the system-access role, or when the
 *            migration role holds it with `ADMIN`, naming them, so a login minted by hand is caught on the next `up`;
 *          - it refuses Postgres below 16 first, naming the server's version: from 16, `SET` membership exists and the
 *            grant above means what it says (R3b-L1).
 *          Every statement is safe to run again: a role or database that exists is kept, and the passwords and grants
 *          are set again, so a re-run after a password change applies it.
 * Boundary: pure; returns text. No password is in the text or in psql's arguments: psql reads the two from its own
 *           environment (`\getenv`, psql 15 and later), which the secrets file fills, into `:'app_password'` and
 *           `:'migrator_password'`; the session sets `log_statement = none` and `log_min_error_statement = panic`, so
 *           a failed `ALTER ROLE` never logs its password (review M2).
 *           Database names come from the build facts, already checked as lower-case names, and are always quoted.
 *           Roles are made one after the other in one session, so two databases never race to make one role (the
 *           unique-violation race of questionnaire X4 check 7).
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A3; ADR 0159 (migrations run as their own role);
 *                     questionnaire X4 (check 7).
 */
import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";

/** The statements that make or update one login role with no extra power. */
function roleStatements(role: string, variable: string): string[] {
  return [
    `SELECT 'CREATE ROLE "${role}"' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${role}')\\gexec`,
    `ALTER ROLE "${role}" WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'${variable}';`,
  ];
}

/** The statements that make one database owned by the migration role and grant the app role its rows. */
function databaseStatements(name: string): string[] {
  const migrator = COMPOSE_DEPLOY.migratorRole;
  const app = COMPOSE_DEPLOY.appRole;
  return [
    `-- The database "${name}": owned by the migration role; the app role reads and writes its rows.`,
    `SELECT 'CREATE DATABASE "${name}" OWNER "${migrator}"' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${name}')\\gexec`,
    `ALTER DATABASE "${name}" OWNER TO "${migrator}";`,
    `REVOKE ALL ON DATABASE "${name}" FROM PUBLIC;`,
    `GRANT CONNECT, TEMPORARY ON DATABASE "${name}" TO "${app}";`,
    `\\connect "${name}"`,
    "REVOKE ALL ON SCHEMA public FROM PUBLIC;",
    `ALTER SCHEMA public OWNER TO "${migrator}";`,
    `GRANT USAGE ON SCHEMA public TO "${app}";`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${app}";`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO "${app}";`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE "${migrator}" IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "${app}";`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE "${migrator}" IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO "${app}";`,
    "\\connect postgres",
  ];
}

/**
 * The roles SQL for `databases`.
 *
 * @param databases - the engine database names of the group (the build facts' `databases[].name`), checked names.
 * @example
 * databaseRolesSqlOf(["channels"]);
 * // "-- Generated by stackra runway compose render. …\nSELECT 'CREATE ROLE \"stackra_migrator\"' …"
 */
export function databaseRolesSqlOf(databases: readonly string[]): string {
  const system = COMPOSE_DEPLOY.systemAccessRole;
  const migrator = COMPOSE_DEPLOY.migratorRole;
  return `${[
    "-- Generated by stackra runway compose render. Do not edit; the next render rewrites it.",
    "-- Purpose: the two least-privilege database roles and one database per engine database, run once by the",
    "--          one-off `roles` service as the Postgres superuser, before the migrations. Safe to run again.",
    "-- Boundary: no password is written here or passed as an argument: psql reads each from its own environment",
    "--           (\\getenv), which the secrets file fills. This session logs no statement, so a failed ALTER ROLE",
    "--           never puts a password in the server log.",
    "\\set ON_ERROR_STOP on",
    "SET log_statement = 'none';",
    "SET log_min_error_statement = 'panic';",
    "-- Postgres 16 or later: SET membership, which the system-access grant below relies on.",
    `DO $version$ BEGIN IF current_setting('server_version_num')::int < ${COMPOSE_DEPLOY.postgresMinimumVersionNum} THEN RAISE EXCEPTION 'Stackra Compose needs Postgres ${COMPOSE_DEPLOY.postgresMinimumMajor} or later; this server is %', current_setting('server_version'); END IF; END $version$;`,
    `\\getenv migrator_password ${COMPOSE_DEPLOY.databaseSecrets.migrator}`,
    `\\getenv app_password ${COMPOSE_DEPLOY.databaseSecrets.app}`,
    "-- The migration role: owns each database's tables; makes no database, role or replication connection.",
    ...roleStatements(COMPOSE_DEPLOY.migratorRole, "migrator_password"),
    "-- The app role: reads and writes rows; changes no table.",
    ...roleStatements(COMPOSE_DEPLOY.appRole, "app_password"),
    "-- The packages' system-access role: no login, no password, no RLS bypass; owns the cross-tenant system functions",
    "-- the package migrations make. The migration role may become it (to hand it those functions), not inherit it,",
    "-- grant it or make any role (no CREATEROLE).",
    `DO $system$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${system}') THEN CREATE ROLE "${system}" NOLOGIN NOBYPASSRLS; END IF; END $system$;`,
    `ALTER ROLE "${system}" WITH NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD NULL;`,
    `REVOKE ADMIN OPTION FOR "${system}" FROM "${migrator}";`,
    `GRANT "${system}" TO "${migrator}" WITH ADMIN FALSE, INHERIT FALSE, SET TRUE;`,
    "-- No other role may hold it, and the migration role never with ADMIN: a login made by hand is refused here.",
    `DO $holders$ DECLARE found text; BEGIN SELECT string_agg(h.rolname || CASE WHEN m.admin_option THEN ' (admin)' ELSE '' END, ', ' ORDER BY h.rolname) INTO found FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid JOIN pg_roles h ON h.oid = m.member WHERE r.rolname = '${system}' AND (h.rolname <> '${migrator}' OR m.admin_option); IF found IS NOT NULL THEN RAISE EXCEPTION 'unexpected holders of ${system}: %; revoke them by hand, then run up again', found; END IF; END $holders$;`,
    ...databases.flatMap((name) => databaseStatements(name)),
  ].join("\n")}\n`;
}
