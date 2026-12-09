/**
 * Stackra file contract:
 * Purpose: unit tests of `deployData`, the data step of `stackra deploy` (STA-3842), on a temporary repository with
 *          one `figentra-data` resource and its cluster file, through memory ports: without `--confirm` a plan with
 *          changes stops the deploy and writes nothing; with it the changes are applied and the next deploy finds none
 *          and ships; a refused plan stops even a confirmed deploy before any write; a dry run plans and writes
 *          nothing; without the cluster's admin URL a dry run lists the declared databases and reads nothing, and a
 *          deploy refuses; every target is checked before any cluster is read; without a Hyperdrive driver a deploy
 *          refuses before reading and a dry run says its Hyperdrive lines were not read; an environment that no
 *          `figentra-data` resource names reads nothing; no printed line carries a value written to the vault.
 * Boundary: test only; temporary folders, memory drivers, no network. The admin URL is a placeholder the memory
 *           drivers never read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decision 8); STA-3842.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import { stringify } from "yaml";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import {
  EU_MAIN_DOCUMENT,
  PAY_MAIN_BLOCK,
} from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { DatabaseRef } from "#core/types/database-ref.type";
import type { RootRunway } from "#core/types/root-runway.type";
import { MemoryDatabaseClusterDriver } from "#node/drivers/memory-database-cluster.driver";
import { MemoryDatabaseProvisionerDriver } from "#node/drivers/memory-database-provisioner.driver";
import { MemoryHyperdriveConfigsDriver } from "#node/drivers/memory-hyperdrive-configs.driver";
import { deployData } from "#node/functions/deploy-data.function";
import type { DataRunPorts } from "#node/types/data-run-ports.type";
import type { DeployDataOptions } from "#node/types/deploy-data-options.type";

/** The job variable the EU cluster file names for its admin URL, set; the memory drivers never read the value. */
const JOB = { DATA_EU_MAIN_ADMIN_URL: "placeholder" };

/** The Pay resource on `eu-main` in staging and production. */
const MAIN_DB = { "main-db": { kind: "postgres", engine: "figentra-data", data: PAY_MAIN_BLOCK } };

/** A second cluster, `eu-ledger`, whose admin URL is another job variable. */
const EU_LEDGER_DOCUMENT = {
  ...EU_MAIN_DOCUMENT,
  key: "eu-ledger",
  admin: { ...EU_MAIN_DOCUMENT.admin, secrets: { adminUrl: "DATA_EU_LEDGER_ADMIN_URL" } },
};

/**
 * A repository whose root runway (project `pay`) holds `resources`, with one file per cluster of `clusters` (the EU
 * cluster by default).
 */
function repository(
  resources: Record<string, unknown> = MAIN_DB,
  clusters: Record<string, unknown> = { "eu-main": EU_MAIN_DOCUMENT },
): {
  root: string;
  runway: RootRunway;
} {
  const root = mkdtempSync(join(tmpdir(), "runway-deploy-data-"));
  writeFileSync(join(root, "runway.yaml"), stringify({ version: 3, project: "pay", resources }));
  mkdirSync(join(root, "data"));
  for (const [key, document] of Object.entries(clusters))
    writeFileSync(join(root, "data", `${key}.yaml`), stringify(document));
  return { root, runway: { project: "pay", resources } as unknown as RootRunway };
}

/**
 * Memory ports shared across the runs of one test (`hyperdrive: false` leaves the Hyperdrive driver out, as a job
 * without a Cloudflare token does), the values the vault received, how often ports were built and how often a
 * database was read.
 */
function memoryPorts({ hyperdrive = true }: { readonly hyperdrive?: boolean } = {}) {
  const values: string[] = [];
  const paths: string[] = [];
  const vault = {
    write: async (path: string, name: string, value: string) => {
      paths.push(path);
      // Only secret values are kept for the leak check; user names are public.
      if (/(PASSWORD|URL)$/.test(name)) values.push(value);
    },
  } as unknown as VaultWriter;
  const provisioner = new MemoryDatabaseProvisionerDriver();
  let reads = 0;
  const describeHeld = provisioner.describe.bind(provisioner);
  provisioner.describe = async (database: DatabaseRef) => {
    reads += 1;
    return describeHeld(database);
  };
  const ports: DataRunPorts = {
    provisioner,
    vault,
    ...(hyperdrive ? { hyperdrive: new MemoryHyperdriveConfigsDriver() } : {}),
    cluster: Object.assign(new MemoryDatabaseClusterDriver(), {
      settings: { max_connections: "400", work_mem: "16MB" },
    }),
  };
  let built = 0;
  return {
    portsOf: () => {
      built += 1;
      return ports;
    },
    built: () => built,
    reads: () => reads,
    values,
    /** The vault paths the logins were written to. */
    paths,
    /** Whether the memory cluster holds Pay's production database. */
    holdsDatabase: async () =>
      (
        await describeHeld({
          cluster: "eu-main",
          region: "eu",
          environment: "production",
          resource: "main-db",
          database: "pay_production",
        })
      ).exists,
  };
}

/** Runs the step for production and answers its report and printed lines. */
async function run(
  repo: { root: string; runway: RootRunway },
  portsOf: () => DataRunPorts,
  options: Partial<DeployDataOptions> = {},
) {
  const lines: string[] = [];
  const report = await deployData(
    {
      repository: repo.root,
      runway: repo.runway,
      environment: "production",
      confirmed: false,
      dryRun: false,
      env: JOB,
      log: (line) => lines.push(line),
      ...options,
    },
    portsOf,
  );
  return { report, lines };
}

describe("deployData", () => {
  it("lists the data target's plan and stops a deploy without --confirm before any write", async () => {
    const repo = repository();
    const memory = memoryPorts();
    const { report, lines } = await run(repo, memory.portsOf);
    expect(lines[0]).toBe("production/data/eu-main → figentra-data");
    expect(lines).toContain(
      "  create           database pay_production: owner pay_production_owner",
    );
    expect(report.outcomes).toMatchObject([
      {
        target: "production/data/eu-main",
        cluster: "eu-main",
        resources: ["main-db"],
        status: "waiting",
      },
    ]);
    expect(report.outcomes[0]?.detail).toMatch(
      /^\d+ change\(s\) wait for --confirm pay-production$/,
    );
    expect(report.stop).toMatch(
      /^data: \d+ change\(s\) on production\/data\/eu-main wait for --confirm pay-production, so the deploy writes and ships nothing$/,
    );
    expect(await memory.holdsDatabase()).toBe(false);
    expect(memory.values).toEqual([]);
  });

  it("writes the logins to the vault environment of the root runway's vault section (STA-3858)", async () => {
    // `production` is `prod`, where `runway vault ensure` made the folders; the plan lines name the same place.
    const repo = repository();
    const withVault = { ...repo, runway: { ...repo.runway, vault: { project: "pay-prod" } } };
    const memory = memoryPorts();
    const applied = await run(withVault, memory.portsOf, { confirmed: true });
    expect(applied.report.outcomes).toMatchObject([{ status: "applied" }]);
    expect(applied.lines.join("\n")).toContain("pay-prod/prod:/runtime/data/main-db/app");
    expect(applied.lines.join("\n")).not.toContain("pay-prod/production:");
    expect(memory.paths.length).toBeGreaterThan(0);
    expect(memory.paths.every((path) => path.startsWith("pay-prod/prod:/"))).toBe(true);
  });

  it("applies the confirmed changes, and the next deploy finds none and ships", async () => {
    const repo = repository();
    const memory = memoryPorts();
    const applied = await run(repo, memory.portsOf, { confirmed: true });
    expect(applied.report.stop).toBeUndefined();
    expect(applied.report.outcomes).toMatchObject([{ status: "applied" }]);
    expect(applied.report.outcomes[0]?.detail).toMatch(
      /^\d+ change\(s\), \d+ credential write\(s\), 1 Hyperdrive configuration\(s\)$/,
    );
    expect(applied.lines).toContainEqual(
      expect.stringMatching(
        /^production\/data\/eu-main: apply \d+ change\(s\), confirmed by --confirm pay-production$/,
      ),
    );
    expect(await memory.holdsDatabase()).toBe(true);

    const next = await run(repo, memory.portsOf);
    expect(next.report).toEqual({
      outcomes: [expect.objectContaining({ status: "unchanged", detail: "no changes" })],
    });
    expect(next.lines).toEqual([
      "production/data/eu-main → figentra-data",
      "  no changes: live matches the declaration",
    ]);

    const printed = [...applied.lines, ...next.lines].join("\n");
    expect(memory.values.length).toBeGreaterThan(0);
    expect(memory.values.filter((value) => value.length >= 16 && printed.includes(value))).toEqual(
      [],
    );
  });

  it("stops even a confirmed deploy on a refused plan, before any write", async () => {
    const repo = repository({
      "main-db": { ...MAIN_DB["main-db"], data: { ...PAY_MAIN_BLOCK, region: "me" } },
    });
    const memory = memoryPorts();
    const { report, lines } = await run(repo, memory.portsOf, { confirmed: true });
    expect(report.outcomes).toMatchObject([{ status: "refused" }]);
    expect(report.stop).toBe(
      "data: the plan of production/data/eu-main is refused, so the deploy writes and ships nothing",
    );
    expect(lines.some((line) => line.startsWith("  refused: "))).toBe(true);
    expect(await memory.holdsDatabase()).toBe(false);
  });

  it("plans on a dry run and writes nothing, even with --confirm", async () => {
    const repo = repository();
    const memory = memoryPorts();
    const { report, lines } = await run(repo, memory.portsOf, { dryRun: true, confirmed: true });
    expect(report.stop).toBeUndefined();
    expect(report.outcomes).toMatchObject([{ status: "planned" }]);
    expect(lines.at(-1)).toBe("  a deploy writes these only with --confirm pay-production");
    expect(await memory.holdsDatabase()).toBe(false);
  });

  it("lists the declared databases on a dry run without the admin URL, where a deploy refuses", async () => {
    const repo = repository();
    const memory = memoryPorts();
    const { report, lines } = await run(repo, memory.portsOf, { dryRun: true, env: {} });
    expect(lines).toEqual([
      "production/data/eu-main → figentra-data",
      "  database pay_production: roles owner, migrator, app, hd, ro; extensions citext, pgcrypto; hyperdrive pay-production",
      "  not planned: DATA_EU_MAIN_ADMIN_URL is not set in this job, so the live cluster was not read",
    ]);
    expect(report).toEqual({ outcomes: [expect.objectContaining({ status: "unread" })] });
    await expect(run(repo, memory.portsOf, { env: {} })).rejects.toThrow(RunwayUnresolvedError);
    await expect(run(repo, memory.portsOf, { env: {} })).rejects.toThrow(
      /DATA_EU_MAIN_ADMIN_URL is not set in this job/,
    );
    expect(memory.built()).toBe(0);
    expect(memory.reads()).toBe(0);
  });

  it("checks every data target before it reads any cluster", async () => {
    const repo = repository(
      {
        ...MAIN_DB,
        "ledger-db": {
          kind: "postgres",
          engine: "figentra-data",
          data: { ...PAY_MAIN_BLOCK, database: "ledger", cluster: { production: "eu-ledger" } },
        },
      },
      { "eu-main": EU_MAIN_DOCUMENT, "eu-ledger": EU_LEDGER_DOCUMENT },
    );
    const memory = memoryPorts();
    await expect(run(repo, memory.portsOf)).rejects.toThrow(
      /^production\/data\/eu-ledger: DATA_EU_LEDGER_ADMIN_URL is not set in this job/,
    );
    expect(memory.reads()).toBe(0);
    expect(await memory.holdsDatabase()).toBe(false);
  });

  it("refuses a deploy that cannot read the declared Hyperdrive, and says so on a dry run", async () => {
    const repo = repository();
    const memory = memoryPorts({ hyperdrive: false });
    await expect(run(repo, memory.portsOf, { confirmed: true })).rejects.toThrow(
      /^production\/data\/eu-main: hyperdrive pay-production cannot be read without the Hyperdrive driver \(CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID\)/,
    );
    expect(memory.reads()).toBe(0);
    expect(await memory.holdsDatabase()).toBe(false);

    const { report, lines } = await run(repo, memory.portsOf, { dryRun: true });
    expect(lines).toContain(
      "  hyperdrive pay-production not read: no Hyperdrive driver in this job (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID), so the plan lists each as new",
    );
    expect(report.outcomes).toMatchObject([{ status: "planned" }]);
    expect(await memory.holdsDatabase()).toBe(false);
  });

  it("reads nothing for an environment that no figentra-data resource names", async () => {
    const repo = repository({
      "main-db": {
        ...MAIN_DB["main-db"],
        data: { ...PAY_MAIN_BLOCK, cluster: { staging: "eu-main" } },
      },
    });
    const memory = memoryPorts();
    expect(await run(repo, memory.portsOf)).toEqual({ report: { outcomes: [] }, lines: [] });
    expect(memory.built()).toBe(0);
  });
});
