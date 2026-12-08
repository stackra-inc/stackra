/**
 * Stackra file contract:
 * Purpose: unit tests of the `postgres` `DatabaseProvisioner` driver's SQL (ADR 0544 decisions 7, 8 and 9) and of
 *          `scramVerifier`, through a fake `SqlConnector` that answers the catalogue queries and records statements:
 *          - a rotation sends only a SCRAM verifier, never the password, and writes the password to the vault;
 *          - `scramVerifier` matches an independently computed verifier (Python's hashlib, RFC 5802/7677 steps);
 *          - `dropDatabase` and `archiveDatabase` touch only the database's own roles, never those of a database
 *            whose live name starts with this one's (`pay_production` and `pay_production_eu`);
 *          - `grant` never revokes another database's memberships.
 * Boundary: test only; no Postgres, no network. The fake matches queries by the catalogue they read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 7, 8, 9; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";

import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RegionKey } from "#core/enums/region-key.enum";
import { dataManagedComment } from "#core/functions/data-managed-comment.function";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { DatabaseRef } from "#core/types/database-ref.type";
import { PostgresDatabaseProvisionerDriver } from "#node/drivers/postgres-database-provisioner.driver";
import { scramVerifier } from "#node/functions/scram-verifier.function";
import type { SqlConnector } from "#node/types/sql-connector.type";

/** The database under test, and its neighbour whose live name starts with its own. */
const REF: DatabaseRef = {
  cluster: "eu-main",
  region: RegionKey.Eu,
  environment: "production",
  resource: "main-db",
  database: "pay_production",
};

/** The managed comment of `main-db` in an environment. */
const MANAGED = dataManagedComment("main-db", "production");

/** One `pg_roles` row as the driver's role query answers it. */
function roleRow(name: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name,
    login: /_[ab]$/.test(name),
    connlimit: -1,
    elevated: false,
    has_password: false,
    comment: MANAGED,
    member_of: [],
    config: [],
    ...extra,
  };
}

/** Roles of `pay_production` and of its neighbour `pay_production_eu`, as the SQL prefix filter returns them. */
const ROLES = [
  roleRow("pay_production_owner", { login: false }),
  roleRow("pay_production_app"),
  roleRow("pay_production_app_a"),
  roleRow("pay_production_app_b"),
  roleRow("pay_production_eu_owner", { login: false }),
  roleRow("pay_production_eu_app"),
  roleRow("pay_production_eu_app_a"),
];

/** A fake connector: answers the catalogue queries the driver sends and records every statement run. */
function fakeConnector(): { connect: SqlConnector; statements: string[] } {
  const statements: string[] = [];
  const connect: SqlConnector = async () => ({
    query: async (sql: string) => {
      if (sql.includes("FROM pg_roles r JOIN pg_authid")) return ROLES;
      if (sql.includes("FROM pg_database d WHERE d.datname"))
        return [
          {
            name: REF.database,
            owner: "pay_production_owner",
            connlimit: -1,
            collate: "C",
            ctype: "C",
            comment: MANAGED,
            public_connect: false,
          },
        ];
      if (sql.includes("FROM pg_auth_members m"))
        return [
          // A neighbour's membership the `pay_production` prefix also matches: never a token of this database.
          { role: "pay_production_eu_migrator", grp: "pay_production_eu_owner" },
        ];
      if (sql.includes("aclexplode(d.datacl)"))
        return [{ role: "pay_production_app" }, { role: "pay_production_eu_app" }];
      return [];
    },
    run: async (batch: readonly string[]) => {
      statements.push(...batch);
    },
  });
  return { connect, statements };
}

describe("scramVerifier", () => {
  it("matches an independently computed SCRAM-SHA-256 verifier", () => {
    const salt = Uint8Array.from({ length: 16 }, (_, index) => index);
    expect(scramVerifier("pencil", salt, 4096)).toBe(
      "SCRAM-SHA-256$4096:AAECAwQFBgcICQoLDA0ODw==$zHCdol2044/ZyWzPLi7oxApCkamKw9Z+E4U/QApd/5Y=:dd5peBOitVnLNFu7VmwP+HiDaaw4OUCv396eVCWhYiE=",
    );
  });
});

describe("PostgresDatabaseProvisionerDriver", () => {
  it("rotates with a verifier only and writes the password blind to the vault", async () => {
    const { connect, statements } = fakeConnector();
    const password = "rotation-test-password-0123456789abcdef";
    const driver = Object.assign(new PostgresDatabaseProvisionerDriver(), {
      connect,
      newPassword: () => password,
    });
    const written: { name: string; value: string }[] = [];
    const vault = {
      write: async (_path: string, name: string, value: string) => {
        written.push({ name, value });
      },
    } as unknown as VaultWriter;
    const record = await driver.rotateCredentials(
      {
        ...REF,
        role: "pay_production_app",
        kind: DataRoleKind.App,
        endpoint: { hosts: ["10.20.0.11"], port: 5433 },
      },
      { project: "pay-prod", environment: "production", path: "/runtime/data/main-db" },
      vault,
    );
    expect(record.active).toBe("a");
    expect(statements.some((sql) => sql.includes("PASSWORD 'SCRAM-SHA-256$4096:"))).toBe(true);
    expect(statements.some((sql) => sql.includes(password))).toBe(false);
    expect(JSON.stringify(record).includes(password)).toBe(false);
    expect(written.find((entry) => entry.name === "MAIN_DB_APP_PASSWORD")?.value).toBe(password);
  });

  it("drops and archives only the database's own roles, never a neighbour's", async () => {
    const now = new Date("2026-12-08T10:00:00.000Z");
    const confirm = {
      name: REF.database,
      finalBackupId: "20261208-093000F",
      finalBackupAt: "2026-12-08T09:30:00.000Z",
    };
    const dropped = fakeConnector();
    await Object.assign(new PostgresDatabaseProvisionerDriver(), {
      connect: dropped.connect,
      now: () => now,
    }).dropDatabase({ ...REF, deletionProtection: false }, confirm);
    expect(dropped.statements).toEqual([
      "DROP DATABASE pay_production WITH (FORCE)",
      "DROP ROLE IF EXISTS pay_production_app_a",
      "DROP ROLE IF EXISTS pay_production_app_b",
      "DROP ROLE IF EXISTS pay_production_app",
      "DROP ROLE IF EXISTS pay_production_owner",
    ]);

    const archived = fakeConnector();
    await Object.assign(new PostgresDatabaseProvisionerDriver(), {
      connect: archived.connect,
    }).archiveDatabase({ ...REF, deletionProtection: false }, { name: REF.database });
    expect(archived.statements.some((sql) => sql.includes("pay_production_eu"))).toBe(false);
    expect(archived.statements).toContain("ALTER ROLE pay_production_app_a NOLOGIN");
  });

  it("never revokes a neighbour database's membership or CONNECT", async () => {
    const { connect, statements } = fakeConnector();
    await Object.assign(new PostgresDatabaseProvisionerDriver(), { connect }).grant({
      ...REF,
      owner: "pay_production_owner",
      schemas: ["public"],
      extensionsSchema: "extensions",
      roles: [{ role: "pay_production_app", kind: DataRoleKind.App }],
    });
    expect(statements.some((sql) => sql.includes("pay_production_eu"))).toBe(false);
  });
});
