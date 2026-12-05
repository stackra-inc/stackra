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
 *          - the packages' system-access role (`stackra_system_access`, `NOLOGIN`, `NOBYPASSRLS`) exists, and the
 *            migration role may act as it and grant it without inheriting it (Postgres 16 `WITH ADMIN TRUE, INHERIT
 *            FALSE, SET TRUE`; `WITH ADMIN OPTION` on 15), because the package migrations grant it to themselves for a
 *            moment and make it the owner of their cross-tenant system functions (`ALTER FUNCTION ... OWNER TO`),
 *            which only a member may do (found by the real two-service app, STA-3273);
 *          - on Postgres 16 and later the migration role also has `CREATEROLE`: those migrations run `CREATE ROLE` for
 *            the system-access role (their own guard catches the duplicate), and Postgres checks the right before the
 *            duplicate. From 16, `CREATEROLE` cannot make a superuser, a replication or an RLS-bypassing role, nor
 *            touch a role the migration role has no `ADMIN` on. On 15 it would, so it is not given, and those
 *            migrations need Postgres 16.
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
    `\\getenv migrator_password ${COMPOSE_DEPLOY.databaseSecrets.migrator}`,
    `\\getenv app_password ${COMPOSE_DEPLOY.databaseSecrets.app}`,
    "-- The migration role: owns each database's tables; makes no database, role or replication connection.",
    ...roleStatements(COMPOSE_DEPLOY.migratorRole, "migrator_password"),
    "-- The app role: reads and writes rows; changes no table.",
    ...roleStatements(COMPOSE_DEPLOY.appRole, "app_password"),
    "-- The packages' system-access role: no login, no RLS bypass; owns the cross-tenant system functions the package",
    "-- migrations make. The migration role may grant and become it (to hand it those functions), not inherit it.",
    `SELECT 'CREATE ROLE "${COMPOSE_DEPLOY.systemAccessRole}" NOLOGIN NOBYPASSRLS' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${COMPOSE_DEPLOY.systemAccessRole}')\\gexec`,
    `ALTER ROLE "${COMPOSE_DEPLOY.systemAccessRole}" WITH NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;`,
    `SELECT CASE WHEN current_setting('server_version_num')::int >= 160000 THEN 'GRANT "${COMPOSE_DEPLOY.systemAccessRole}" TO "${COMPOSE_DEPLOY.migratorRole}" WITH ADMIN TRUE, INHERIT FALSE, SET TRUE' ELSE 'GRANT "${COMPOSE_DEPLOY.systemAccessRole}" TO "${COMPOSE_DEPLOY.migratorRole}" WITH ADMIN OPTION' END\\gexec`,
    "-- The package migrations' own CREATE ROLE needs CREATEROLE even for an existing role; from Postgres 16 it cannot",
    "-- raise any role above the migration role's own rights.",
    `SELECT 'ALTER ROLE "${COMPOSE_DEPLOY.migratorRole}" WITH CREATEROLE' WHERE current_setting('server_version_num')::int >= 160000\\gexec`,
    ...databases.flatMap((name) => databaseStatements(name)),
  ].join("\n")}\n`;
}
