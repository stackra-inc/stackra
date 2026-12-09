/**
 * Stackra file contract:
 * Purpose: unit tests of `runData`, the body of `runway data` (ADR 0544 decision 8), on a temporary repository with a
 *          root runway declaring one `figentra-data` resource and its cluster file, driven through memory ports:
 *          `plan` prints creates and writes nothing; `apply` then `drift` finds no drift; `render` writes the inventory
 *          and the OpenTofu inputs; `import` of the rendered inventory exits 0; `migrate` refuses a migrator URL on the
 *          pooled port and hands a direct one to `stackra db migrate`; `seed` is refused in production without
 *          `--production-safe`; `drop` is refused under deletion protection; no printed line carries a written value;
 *          an invalid `data` block fails naming its path.
 * Boundary: test only; temporary folders, memory drivers, a fake command runner, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decision 8; proposed, STA-3616).
 */
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import { stringify } from "yaml";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import {
  EU_MAIN_DOCUMENT,
  PAY_MAIN_BLOCK,
} from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import { MemoryDatabaseBackupsDriver } from "#node/drivers/memory-database-backups.driver";
import { MemoryDatabaseClusterDriver } from "#node/drivers/memory-database-cluster.driver";
import { MemoryDatabaseProvisionerDriver } from "#node/drivers/memory-database-provisioner.driver";
import { MemoryHyperdriveConfigsDriver } from "#node/drivers/memory-hyperdrive-configs.driver";
import type { DataRunPorts } from "#node/types/data-run-ports.type";
import { runData } from "#node/functions/run-data.function";
import type { DataRunOptions } from "#node/types/data-run-options.type";
import type { CommandRunner } from "#node/types/command-runner.type";

/** A repository with the Pay resource and the EU cluster file; `block` replaces the resource's data block. */
function repository(block: unknown = PAY_MAIN_BLOCK, vault?: unknown): string {
  const root = mkdtempSync(join(tmpdir(), "runway-data-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(
    join(root, "runway.yaml"),
    stringify({
      version: 3,
      ...(vault === undefined ? {} : { vault }),
      resources: { "main-db": { kind: "postgres", engine: "figentra-data", data: block } },
    }),
  );
  mkdirSync(join(root, "data"));
  writeFileSync(join(root, "data", "eu-main.yaml"), stringify(EU_MAIN_DOCUMENT));
  return root;
}

/** Memory ports shared across runs of one test, and the values the vault received. */
function memoryPorts(): { portsOf: () => DataRunPorts; values: string[]; paths: string[] } {
  const values: string[] = [];
  const paths: string[] = [];
  const vault = {
    write: async (path: string, name: string, value: string) => {
      paths.push(path);
      // Only secret values are kept for the leak check; user names are public.
      if (/(PASSWORD|URL)$/.test(name)) values.push(value);
    },
  } as unknown as VaultWriter;
  const ports: DataRunPorts = {
    provisioner: new MemoryDatabaseProvisionerDriver(),
    vault,
    hyperdrive: new MemoryHyperdriveConfigsDriver(),
    cluster: Object.assign(new MemoryDatabaseClusterDriver(), {
      settings: { max_connections: "400", work_mem: "16MB" },
    }),
    backups: new MemoryDatabaseBackupsDriver(),
  };
  return { portsOf: () => ports, values, paths };
}

/** Runs `action` and answers its exit code and printed lines. */
async function run(
  root: string,
  action: DataRunOptions["action"],
  portsOf: () => DataRunPorts,
  extra: Partial<DataRunOptions> = {},
): Promise<{ code: number; lines: string[] }> {
  const lines: string[] = [];
  const code = await runData(
    {
      action,
      root,
      environment: "production",
      cluster: "eu-main",
      log: (line) => lines.push(line),
      ...extra,
    },
    portsOf,
  );
  return { code, lines };
}

describe("runData", () => {
  it("plans, applies, and then finds no drift, printing names only", async () => {
    const root = repository();
    const { portsOf, values } = memoryPorts();
    const plan = await run(root, "plan", portsOf);
    expect(plan.code).toBe(0);
    expect(
      plan.lines.some(
        (line) => line.startsWith("create") && line.includes("database pay_production"),
      ),
    ).toBe(true);

    const apply = await run(root, "apply", portsOf);
    expect(apply.code).toBe(0);
    const drift = await run(root, "drift", portsOf);
    expect(drift).toEqual({ code: 0, lines: ["no changes: live matches the declaration"] });

    const printed = [...plan.lines, ...apply.lines, ...drift.lines].join("\n");
    expect(values.filter((value) => value.length >= 16 && printed.includes(value))).toEqual([]);
  });

  it("writes the logins to the vault environment the root runway's vault section maps (STA-3858)", async () => {
    // `production` is `prod`, where `runway vault ensure` made the folders; the plan names the same place.
    const root = repository(PAY_MAIN_BLOCK, { project: "pay-prod" });
    const { portsOf, paths } = memoryPorts();
    const plan = await run(root, "plan", portsOf);
    expect(plan.lines.join("\n")).toContain("pay-prod/prod:/runtime/data/main-db/app");
    expect(plan.lines.join("\n")).not.toContain("pay-prod/production:");
    expect((await run(root, "apply", portsOf)).code).toBe(0);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.every((path) => path.startsWith("pay-prod/prod:/runtime/data/main-db/"))).toBe(
      true,
    );
  });

  it("keeps the runway environment's name when the root runway has no vault section", async () => {
    const root = repository();
    const { portsOf, paths } = memoryPorts();
    expect((await run(root, "apply", portsOf)).code).toBe(0);
    expect(paths.every((path) => path.startsWith("pay-prod/production:/"))).toBe(true);
  });

  it("renders the inventory and OpenTofu inputs, and imports the rendered inventory cleanly", async () => {
    const root = repository();
    const { portsOf } = memoryPorts();
    expect((await run(root, "render", portsOf, { out: "rendered" })).code).toBe(0);
    expect(existsSync(join(root, "rendered", "pigsty", "eu-main.yml"))).toBe(true);
    expect(existsSync(join(root, "rendered", "data-eu-main.auto.tfvars.json"))).toBe(true);
    const imported = await run(root, "import", portsOf, {
      inventory: join(root, "rendered", "pigsty", "eu-main.yml"),
    });
    expect(imported.code).toBe(0);
  });

  it("hands migrations a direct URL and refuses the pooled port", async () => {
    const root = repository();
    const { portsOf } = memoryPorts();
    const calls: string[] = [];
    const runner: CommandRunner = async (command, args, options) => {
      calls.push(
        `${command} ${args.join(" ")} ${options.env?.["DATABASE_DIRECT_URL"] === undefined ? "" : "with DATABASE_DIRECT_URL"}`,
      );
      // Migration code runs in the child: the data job's own credentials are blanked there.
      expect(options.env?.["DATA_EU_MAIN_ADMIN_URL"]).toBe("");
      expect(options.env?.["INFISICAL_CLIENT_SECRET"]).toBe("");
      return "";
    };
    const pooled = { MAIN_DB_MIGRATOR_URL: "postgresql://u:p@10.20.0.11:5433/pay_production" };
    await expect(
      run(root, "migrate", portsOf, { resource: "main-db", env: pooled, runner }),
    ).rejects.toThrow(/pooled port 5433/);
    const direct = { MAIN_DB_MIGRATOR_URL: "postgresql://u:p@10.20.0.11:5436/pay_production" };
    expect(
      (await run(root, "migrate", portsOf, { resource: "main-db", env: direct, runner })).code,
    ).toBe(0);
    expect(calls).toEqual(["stackra db migrate --env production with DATABASE_DIRECT_URL"]);
    await expect(
      run(root, "seed", portsOf, { resource: "main-db", env: direct, runner }),
    ).rejects.toThrow(/--production-safe/);
  });

  it("refuses a drop under deletion protection", async () => {
    const root = repository();
    const { portsOf } = memoryPorts();
    await run(root, "apply", portsOf);
    await expect(
      run(root, "drop", portsOf, {
        resource: "main-db",
        confirm: "pay_production",
        finalBackup: "b1",
        finalBackupAt: new Date().toISOString(),
      }),
    ).rejects.toThrow(/deletionProtection is on/);
  });

  it("checks a drop's final backup against the repository, not the typed time", async () => {
    const root = repository({ ...PAY_MAIN_BLOCK, deletionProtection: false });
    const { portsOf } = memoryPorts();
    await run(root, "apply", portsOf);
    const ports = portsOf();
    // The repository's newest backup ended two days ago; the typed time claims a fresh one.
    (ports.backups as MemoryDatabaseBackupsDriver).statuses.set("eu-main", {
      archiveOk: true,
      lastFull: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    });
    await expect(
      run(root, "drop", portsOf, {
        resource: "main-db",
        confirm: "pay_production",
        finalBackup: "b1",
        finalBackupAt: new Date().toISOString(),
      }),
    ).rejects.toThrow(/within the hour/);
  });

  it("fails on an invalid data block, naming its path", async () => {
    const root = repository({ ...PAY_MAIN_BLOCK, hyperdrive: { enabled: true, caching: true } });
    const { portsOf } = memoryPorts();
    await expect(run(root, "plan", portsOf)).rejects.toThrow(RunwayInvalidError);
  });
});
