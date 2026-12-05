/**
 * Stackra file contract:
 * Purpose: unit tests of `databaseRolesSqlOf` (STA-3273): one database gives the golden roles SQL byte for byte; the
 *          two roles get no superuser, database, role or replication power; no password appears, only the psql
 *          variables; every database is owned by the migration role with the app role's row grants; and the role
 *          statements come once, before any database, however many databases there are; the packages' system-access
 *          role exists and the migration role may become it without inheriting it.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10 and item A3.
 */
import { describe, expect, it } from "@stackra/testing";

import { goldenBody } from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import { databaseRolesSqlOf } from "#core/functions/database-roles-sql-of.function";

describe("databaseRolesSqlOf", () => {
  it("writes the golden roles SQL for one database", () => {
    expect(databaseRolesSqlOf(["channels"])).toBe(goldenBody("compose-roles.fixture.sql"));
  });

  it("gives both roles no extra power and takes the passwords from psql variables only", () => {
    const sql = databaseRolesSqlOf(["channels"]);
    for (const role of ["stackra_app", "stackra_migrator"])
      expect(sql).toContain(
        `ALTER ROLE "${role}" WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'`,
      );
    expect(sql).toContain("\\getenv app_password STACKRA_DB_APP_PASSWORD");
    expect(sql).toContain("\\getenv migrator_password STACKRA_DB_MIGRATOR_PASSWORD");
    expect(sql).toContain("SET log_min_error_statement = 'panic';");
    expect(sql).toContain(":'app_password'");
    expect(sql).toContain(":'migrator_password'");
    expect(sql).not.toMatch(/PASSWORD '/);
  });

  it("makes the packages' system-access role, which the migration role may become but does not inherit", () => {
    const sql = databaseRolesSqlOf(["catalogue"]);
    expect(sql).toContain(
      `SELECT 'CREATE ROLE "stackra_system_access" NOLOGIN NOBYPASSRLS' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'stackra_system_access')\\gexec`,
    );
    expect(sql).toContain(
      'ALTER ROLE "stackra_system_access" WITH NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;',
    );
    expect(sql).toContain(
      `'GRANT "stackra_system_access" TO "stackra_migrator" WITH ADMIN TRUE, INHERIT FALSE, SET TRUE'`,
    );
    // never to the app role
    expect(sql).not.toContain('TO "stackra_app" WITH INHERIT');
    // CREATEROLE for the migration role on Postgres 16 and later only, after its NOCREATEROLE
    const grant = `SELECT 'ALTER ROLE "stackra_migrator" WITH CREATEROLE' WHERE current_setting('server_version_num')::int >= 160000\\gexec`;
    expect(sql).toContain(grant);
    expect(sql.indexOf(grant)).toBeGreaterThan(
      sql.indexOf('ALTER ROLE "stackra_migrator" WITH LOGIN'),
    );
  });

  it("makes each database once, owned by the migration role, with the app role's row grants", () => {
    const sql = databaseRolesSqlOf(["channels", "orders"]);
    // the two login roles and the system-access role, once each, before any database
    expect(sql.match(/'CREATE ROLE/g)).toHaveLength(3);
    expect(sql.indexOf('CREATE ROLE "stackra_app"')).toBeLessThan(sql.indexOf("CREATE DATABASE"));
    for (const name of ["channels", "orders"]) {
      expect(sql).toContain(`'CREATE DATABASE "${name}" OWNER "stackra_migrator"'`);
      expect(sql).toContain(`\\connect "${name}"`);
      expect(sql).toContain(`REVOKE ALL ON DATABASE "${name}" FROM PUBLIC;`);
    }
    expect(sql).toContain(
      'ALTER DEFAULT PRIVILEGES FOR ROLE "stackra_migrator" IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "stackra_app";',
    );
  });
});
