/**
 * Stackra file contract:
 * Purpose: unit tests of `databaseRolesSqlOf` (STA-3273): one database gives the golden roles SQL byte for byte; the
 *          two roles get no superuser, database, role or replication power; no password appears, only the psql
 *          variables; every database is owned by the migration role with the app role's row grants; and the role
 *          statements come once, before any database, however many databases there are; the packages' system-access
 *          role is made by the superuser and the migration role may only `SET` it (no `ADMIN`, no `CREATEROLE`, any
 *          other holder refused, R3b-M1); Postgres below 16 is refused first (R3b-L1).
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

  it("makes the system-access role itself; the migration role may only SET it, never make or grant a role", () => {
    const sql = databaseRolesSqlOf(["catalogue"]);
    expect(sql).toContain(
      `DO $system$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'stackra_system_access') THEN CREATE ROLE "stackra_system_access" NOLOGIN NOBYPASSRLS; END IF; END $system$;`,
    );
    expect(sql).toContain(
      'ALTER ROLE "stackra_system_access" WITH NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD NULL;',
    );
    expect(sql).toContain(
      'GRANT "stackra_system_access" TO "stackra_migrator" WITH ADMIN FALSE, INHERIT FALSE, SET TRUE;',
    );
    // an ADMIN option an earlier run gave is taken back before the grant
    expect(
      sql.indexOf('REVOKE ADMIN OPTION FOR "stackra_system_access" FROM "stackra_migrator";'),
    ).toBeLessThan(sql.indexOf('GRANT "stackra_system_access" TO "stackra_migrator"'));
    // never to the app role, and the migration role never gets CREATEROLE or ADMIN (R3b-M1)
    expect(sql).not.toContain('TO "stackra_app" WITH');
    expect(sql).not.toMatch(/WITH CREATEROLE|ADMIN TRUE|ADMIN OPTION'/);
    // any other holder, or an ADMIN holder, is refused on every run
    expect(sql).toContain("AND (h.rolname <> 'stackra_migrator' OR m.admin_option)");
    expect(sql).toContain("RAISE EXCEPTION 'unexpected holders of stackra_system_access: %");
  });

  it("refuses Postgres below 16 before it makes anything (R3b-L1)", () => {
    const sql = databaseRolesSqlOf(["catalogue"]);
    const refusal = sql.indexOf(
      "current_setting('server_version_num')::int < 160000 THEN RAISE EXCEPTION",
    );
    expect(refusal).toBeGreaterThan(0);
    expect(refusal).toBeLessThan(sql.indexOf("CREATE ROLE"));
  });

  it("makes each database once, owned by the migration role, with the app role's row grants", () => {
    const sql = databaseRolesSqlOf(["channels", "orders"]);
    // the two login roles and the system-access role, once each, before any database
    expect(sql.match(/'CREATE ROLE/g)).toHaveLength(2);
    expect(sql.match(/THEN CREATE ROLE/g)).toHaveLength(1);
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
