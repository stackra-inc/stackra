/**
 * Stackra file contract:
 * Purpose: unit tests of Figentra Data's apply and rotation on the memory drivers (ADR 0544 decisions 3, 7, 8, 9):
 *          the memory provisioner passes every conformance case; an apply creates everything, gives each login kind a
 *          first password in the vault under its declared names, creates the Hyperdrive configuration with caching off
 *          for the `hd` alternate, and a re-apply changes and rotates nothing; a Hyperdrive found with caching on is
 *          repaired by rotating `hd`; `rotateData` alternates `a`/`b` and `retireData` disables the replaced alternate
 *          only after the grace period; a restart-only setting is scheduled in the maintenance window through the
 *          cluster driver; no outcome, step or record carries a written value.
 * Boundary: test only; memory drivers, a fixed clock, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 3, 7, 8, 9; Contract "Tests"; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";

import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { payDeclaration } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { applyData } from "#core/functions/apply-data.function";
import { readDataLive } from "#core/functions/read-data-live.function";
import { rotateData } from "#core/functions/rotate-data.function";
import { retireData } from "#core/functions/retire-data.function";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import { MemoryDatabaseClusterDriver } from "#node/drivers/memory-database-cluster.driver";
import { MemoryDatabaseProvisionerDriver } from "#node/drivers/memory-database-provisioner.driver";
import { MemoryHyperdriveConfigsDriver } from "#node/drivers/memory-hyperdrive-configs.driver";
import { runDatabaseProvisionerConformance } from "#node/functions/run-database-provisioner-conformance.function";

/** A vault that records names and values (values only to prove they never leak). */
function vault(): VaultWriter & { names: string[]; values: string[] } {
  const names: string[] = [];
  const values: string[] = [];
  const write = async (path: string, name: string, value: string): Promise<void> => {
    names.push(`${path}/${name}`);
    // Only secret values are kept for the leak check; user names are public.
    if (/(PASSWORD|URL)$/.test(name)) values.push(value);
  };
  return { names, values, write } as unknown as VaultWriter & { names: string[]; values: string[] };
}

/** A clock the test moves. */
function clock(start: string): { now: () => Date; advanceHours: (hours: number) => void } {
  let at = Date.parse(start);
  return { now: () => new Date(at), advanceHours: (hours) => void (at += hours * 3_600_000) };
}

describe("MemoryDatabaseProvisionerDriver", () => {
  it("passes the provisioner conformance suite", async () => {
    const results = await runDatabaseProvisionerConformance(
      () => new MemoryDatabaseProvisionerDriver(),
    );
    expect(results.filter((result) => !result.passed)).toEqual([]);
    expect(results).toHaveLength(7);
  });
});

describe("applyData on memory drivers", () => {
  it("creates everything, writes names to the vault, sets Hyperdrive caching off, and re-applies as a no-op", async () => {
    const time = clock("2026-12-08T10:00:00Z");
    const provisioner = Object.assign(new MemoryDatabaseProvisionerDriver(), { now: time.now });
    const hyperdrive = new MemoryHyperdriveConfigsDriver();
    const cluster = Object.assign(new MemoryDatabaseClusterDriver(), {
      settings: { max_connections: "400", work_mem: "16MB" },
      now: time.now,
    });
    const secrets = vault();
    const ports = { provisioner, vault: secrets, hyperdrive, cluster };
    const declared = payDeclaration("production");

    const first = await applyData(declared, await readDataLive(declared, ports), ports);
    expect(first.applied).toBe(true);
    expect(first.rotations.map((rotation) => rotation.role).sort()).toEqual([
      "pay_production_app",
      "pay_production_hd",
      "pay_production_migrator",
      "pay_production_ro",
    ]);
    expect(secrets.names).toContain("pay-prod/production:/runtime/data/main-db/app/DATABASE_URL");
    expect(secrets.names).toContain(
      "pay-prod/production:/runtime/data/main-db/migrator/DATABASE_DIRECT_URL",
    );
    const config = hyperdrive.configs.get(first.hyperdrive[0]?.name ?? "");
    expect(config).toMatchObject({
      caching: false,
      passwordSet: true,
      user: "pay_production_hd_a",
    });

    const shown = JSON.stringify(first);
    expect(secrets.values.filter((value) => value.length >= 16 && shown.includes(value))).toEqual(
      [],
    );
    expect(provisioner.statements.join("\n")).not.toMatch(/PASSWORD '/);

    const again = await applyData(declared, await readDataLive(declared, ports), ports);
    expect(again.outcomes.filter((outcome) => outcome.status !== "unchanged")).toEqual([]);
    expect(again.rotations).toEqual([]);
    expect(again.hyperdrive).toEqual([]);
  });

  it("repairs a Hyperdrive configuration found with caching on by rotating hd", async () => {
    const provisioner = new MemoryDatabaseProvisionerDriver();
    const hyperdrive = new MemoryHyperdriveConfigsDriver();
    const ports = {
      provisioner,
      vault: vault(),
      hyperdrive,
      cluster: Object.assign(new MemoryDatabaseClusterDriver(), {
        settings: { max_connections: "400", work_mem: "16MB" },
      }),
    };
    const declared = payDeclaration("production");
    await applyData(declared, await readDataLive(declared, ports), ports);
    const name = [...hyperdrive.configs.keys()][0] ?? "";
    const stored = hyperdrive.configs.get(name);
    if (stored !== undefined) hyperdrive.configs.set(name, { ...stored, caching: true });

    const repaired = await applyData(declared, await readDataLive(declared, ports), ports);
    expect(repaired.rotations.map((rotation) => rotation.role)).toEqual(["pay_production_hd"]);
    expect(hyperdrive.configs.get(name)?.caching).toBe(false);
    expect(hyperdrive.configs.get(name)?.user).toBe("pay_production_hd_b");
  });

  it("schedules a restart-only setting in the maintenance window", async () => {
    const time = clock("2026-12-08T10:00:00Z");
    const cluster = Object.assign(new MemoryDatabaseClusterDriver(), {
      settings: { max_connections: "400", work_mem: "16MB" },
      now: time.now,
    });
    const ports = {
      provisioner: new MemoryDatabaseProvisionerDriver(),
      vault: vault(),
      hyperdrive: new MemoryHyperdriveConfigsDriver(),
      cluster,
    };
    const declared = payDeclaration("production", {
      cluster: {
        settings: { overrides: { max_connections: 400, work_mem: "16MB", shared_buffers: "4GB" } },
      },
    });
    const report = await applyData(declared, await readDataLive(declared, ports), ports);
    expect(report.pendingRestart).toEqual(["shared_buffers"]);
    expect(cluster.calls).toContain("restart data-fsn1-1 at 2026-12-13T02:00:00.000Z");
  });
});

describe("rotateData and retireData", () => {
  it("alternates the login and retires the replaced one only after the grace period", async () => {
    const time = clock("2026-12-08T10:00:00Z");
    const provisioner = Object.assign(new MemoryDatabaseProvisionerDriver(), { now: time.now });
    const ports = {
      provisioner,
      vault: vault(),
      hyperdrive: new MemoryHyperdriveConfigsDriver(),
      cluster: Object.assign(new MemoryDatabaseClusterDriver(), {
        settings: { max_connections: "400", work_mem: "16MB" },
      }),
    };
    const declared = payDeclaration("production");
    await applyData(declared, await readDataLive(declared, ports), ports);

    time.advanceHours(1);
    const [rotated] = await rotateData(declared, ports, { kinds: [DataRoleKind.App] });
    expect(rotated?.rotation).toMatchObject({
      role: "pay_production_app",
      active: "b",
      replaced: "a",
    });

    time.advanceHours(2);
    expect(await retireData(declared, ports, { now: time.now() })).toEqual([]);

    time.advanceHours(24);
    const retired = await retireData(declared, ports, { now: time.now() });
    expect(retired.map((entry) => entry.target)).toEqual(["pay_production_app_a"]);
    expect(provisioner.roles.get("pay_production_app_a")?.login).toBe(false);
    expect(provisioner.roles.get("pay_production_app_b")?.login).toBe(true);
  });
});
