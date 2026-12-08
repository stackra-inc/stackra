/**
 * Stackra file contract:
 * Purpose: `runDatabaseProvisionerConformance(make)`, the conformance cases every `DatabaseProvisioner` driver must
 *          pass
 *          (ADR 0544 Contract, "Tests"), run against a fresh driver from `make` on a fixed one-cluster, one-database
 *          declaration:
 *          - idempotent re-apply: a second apply of the same declaration answers `unchanged` throughout and plans nothing;
 *          - least privilege: the database's grant tokens are exactly the declared ones (the app role is not a member of
 *            the owner; `ro` is a member of nothing that writes);
 *          - lock-down: `CONNECT` is revoked from `PUBLIC`, and no other database's role may connect;
 *          - an extension outside the allowlist is refused before anything changes;
 *          - rotation: two rotations alternate `a` then `b`, write the declared names to the vault, and no record or step
 *            carries the password;
 *          - archive and drop refused under deletion protection, and drop refused without the live name;
 *          - drift found and reported: a changed declaration plans a change.
 *          The `memory` driver runs it in unit tests; the `postgres` driver against Postgres 18 behind PgBouncer, and the
 *          `pigsty` driver against a one-node sandbox, run it in CI when those exist (row-level security and the
 *          no-dropped-connection rotation need a real server and are those suites' own extra cases).
 * Boundary: no test framework: it answers one row per case (`passed`, `detail`), so any runner can assert on it. The
 *           vault it hands drivers keeps names only; the generated passwords are checked for absence and dropped.
 * Runtime: node
 * Governing contract: ADR 0544 (Contract "Tests"; proposed, STA-3616); ADR 0263 (driver conformance).
 */
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { applyData } from "#core/functions/apply-data.function";
import { dataSpecsOf } from "#core/functions/data-specs-of.function";
import { parseDataCluster } from "#core/functions/parse-data-cluster.function";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import { planData } from "#core/functions/plan-data.function";
import { readDataLive } from "#core/functions/read-data-live.function";
import type { DatabaseProvisioner } from "#core/ports/database-provisioner.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { ConformanceResult } from "#node/types/conformance-result.type";

/** The fixed cluster: one primary, no replica, the default allowlist. */
const CLUSTER = {
  key: "conformance",
  region: "eu",
  jurisdiction: "eu",
  nodes: [
    { name: "data-1", role: "primary", location: "fsn1", class: "ccx23", privateIp: "10.20.0.11" },
  ],
  admin: {
    vault: { project: "data", environment: "conformance", path: "/clusters/conformance" },
    secrets: { adminUrl: "DATA_CONFORMANCE_ADMIN_URL" },
  },
  etcd: { members: ["data-1"] },
};

/** The fixed database block. */
const DATABASE = {
  database: "shop",
  cluster: { test: "conformance" },
  region: "eu",
  schemas: ["app"],
  extensions: ["citext"],
  deletionProtection: true,
  vault: { project: "shop-test", path: "/runtime/data/main-db" },
};

/** The declaration with `override` merged into the database block. */
function declaration(override: Record<string, unknown> = {}): DataDeclaration {
  return {
    cluster: parseDataCluster(CLUSTER, "conformance cluster"),
    databases: [parseDataDatabase("main-db", { ...DATABASE, ...override }, "conformance database")],
    environment: "test",
  };
}

/** A vault that keeps names and remembers each value only long enough to check it never leaks. */
function blindVault(): VaultWriter & { readonly names: string[]; readonly values: string[] } {
  const names: string[] = [];
  const values: string[] = [];
  const write = async (path: string, name: string, value: string): Promise<void> => {
    names.push(`${path}/${name}`);
    // Only secret values are kept for the leak check; user names are public.
    if (/(PASSWORD|URL)$/.test(name)) values.push(value);
  };
  return { names, values, write } as unknown as VaultWriter & {
    readonly names: string[];
    readonly values: string[];
  };
}

/**
 * Runs every case against drivers from `make`.
 *
 * @param make - a fresh, empty driver for each case.
 * @example
 * const results = await runDatabaseProvisionerConformance(() => new MemoryDatabaseProvisionerDriver());
 * expect(results.filter((result) => !result.passed)).toEqual([]);
 */
export async function runDatabaseProvisionerConformance(
  make: () => DatabaseProvisioner | Promise<DatabaseProvisioner>,
): Promise<ConformanceResult[]> {
  const results: ConformanceResult[] = [];
  const check = async (name: string, body: () => Promise<string | undefined>): Promise<void> => {
    try {
      const failure = await body();
      results.push(
        failure === undefined
          ? { case: name, passed: true }
          : { case: name, passed: false, detail: failure },
      );
    } catch (error) {
      results.push({
        case: name,
        passed: false,
        detail: `threw: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  };
  /** A driver with the declaration applied once. */
  const applied = async (override: Record<string, unknown> = {}) => {
    const provisioner = await make();
    const vault = blindVault();
    const declared = declaration(override);
    const report = await applyData(declared, await readDataLive(declared, { provisioner }), {
      provisioner,
      vault,
    });
    return { provisioner, vault, declared, report };
  };

  await check("idempotent re-apply", async () => {
    const { provisioner, vault, declared, report } = await applied();
    if (!report.applied) return `first apply refused: ${report.plan.problems.join("; ")}`;
    const again = await applyData(declared, await readDataLive(declared, { provisioner }), {
      provisioner,
      vault,
    });
    const changed = again.outcomes
      .filter((outcome) => outcome.status !== "unchanged")
      .map((outcome) => outcome.target);
    if (changed.length > 0) return `second apply changed ${changed.join(", ")}`;
    if (again.rotations.length > 0) return "second apply rotated credentials";
    const plan = planData(declared, await readDataLive(declared, { provisioner }));
    return plan.lines.length === 0
      ? undefined
      : `plan after apply: ${plan.lines.map((line) => line.target).join(", ")}`;
  });

  await check("least privilege", async () => {
    const { provisioner, declared } = await applied();
    const specs = dataSpecsOf(
      declared.cluster,
      declared.databases[0] as DataDeclaration["databases"][number],
      "test",
    );
    const state = await provisioner.describe(specs.database);
    const app = specs.roles.find((role) => role.kind === DataRoleKind.App)?.role ?? "";
    const ro = specs.roles.find((role) => role.kind === DataRoleKind.Ro)?.role ?? "";
    const bad = state.grants.filter(
      (token) =>
        token === `member:${app}:${specs.database.owner}` || token.startsWith(`member:${ro}:`),
    );
    return bad.length === 0 ? undefined : `unexpected memberships: ${bad.join(", ")}`;
  });

  await check("lock-down", async () => {
    const { provisioner, declared } = await applied();
    const specs = dataSpecsOf(
      declared.cluster,
      declared.databases[0] as DataDeclaration["databases"][number],
      "test",
    );
    const state = await provisioner.describe(specs.database);
    if (state.publicConnectRevoked !== true) return "CONNECT is still granted to PUBLIC";
    const foreign = state.grants.filter(
      (token) =>
        token.startsWith("connect:") &&
        !token.slice("connect:".length).startsWith(`${specs.database.database}_`),
    );
    return foreign.length === 0 ? undefined : `foreign roles may connect: ${foreign.join(", ")}`;
  });

  await check("extension outside the allowlist refused", async () => {
    const { provisioner, declared } = await applied();
    const specs = dataSpecsOf(
      declared.cluster,
      declared.databases[0] as DataDeclaration["databases"][number],
      "test",
    );
    const before = await provisioner.describe(specs.database);
    try {
      await provisioner.ensureExtension(
        { ...specs.database, name: "timescaledb", schema: "extensions" },
        declared.cluster.extensions.allowlist,
      );
      return "timescaledb was accepted";
    } catch {
      const after = await provisioner.describe(specs.database);
      return after.extensions.length === before.extensions.length
        ? undefined
        : "refused, but the database changed";
    }
  });

  await check("rotation alternates and writes names only", async () => {
    const { provisioner, declared } = await applied();
    const specs = dataSpecsOf(
      declared.cluster,
      declared.databases[0] as DataDeclaration["databases"][number],
      "test",
    );
    const login = specs.logins.find((entry) => entry.kind === DataRoleKind.App);
    if (login === undefined) return "no app login";
    const vault = blindVault();
    const first = await provisioner.rotateCredentials(login, specs.vault, vault);
    const second = await provisioner.rotateCredentials(login, specs.vault, vault);
    if (first.active === second.active) return `both rotations made ${first.active} active`;
    if (second.replaced !== first.active)
      return `the second rotation replaced ${String(second.replaced)}, not ${first.active}`;
    if (!vault.names.some((name) => name.endsWith("/MAIN_DB_APP_PASSWORD")))
      return "MAIN_DB_APP_PASSWORD was not written";
    const shown = JSON.stringify([first, second]);
    const leaked = vault.values.filter((value) => value.length >= 16 && shown.includes(value));
    return leaked.length === 0 ? undefined : "a rotation record carries a written value";
  });

  await check("archive and drop refused under protection", async () => {
    const { provisioner, declared } = await applied();
    const specs = dataSpecsOf(
      declared.cluster,
      declared.databases[0] as DataDeclaration["databases"][number],
      "test",
    );
    const ref = { ...specs.database, deletionProtection: true };
    const confirm = {
      name: specs.database.database,
      finalBackupId: "b1",
      finalBackupAt: new Date().toISOString(),
    };
    for (const call of [
      () => provisioner.archiveDatabase(ref, confirm),
      () => provisioner.dropDatabase(ref, confirm),
    ])
      try {
        await call();
        return "a protected database was archived or dropped";
      } catch {
        // Refused, as it must be.
      }
    try {
      await provisioner.dropDatabase(
        { ...ref, deletionProtection: false },
        { ...confirm, name: "wrong" },
      );
      return "drop ran without the live name";
    } catch {
      return (await provisioner.describe(specs.database)).exists
        ? undefined
        : "the database is gone after refusals";
    }
  });

  await check("drift found and reported", async () => {
    const { provisioner } = await applied();
    const changed = declaration({ connectionLimit: 42 });
    const plan = planData(changed, await readDataLive(changed, { provisioner }));
    return plan.lines.some((line) => line.detail.includes("42"))
      ? undefined
      : "a changed connection limit was not planned";
  });

  return results;
}
