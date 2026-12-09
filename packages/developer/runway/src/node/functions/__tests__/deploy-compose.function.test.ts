/**
 * Stackra file contract:
 * Purpose: unit tests of `deployCompose` and `rollbackCompose` (STA-3856 gap G1) with the memory host, vault and
 *          ingress drivers only: the names-only run reads no vault and reaches no host; a first apply stores, ups and
 *          records the revision, writes ZITADEL's first-instance token into the vault by name and holds the tunnel
 *          route; an output the vault holds is kept, one no service wrote is refused, and a stack with outputs needs a
 *          vault writer; a re-apply of the same runway changes nothing; a changed
 *          runway is a new revision; a missing vault name refuses before the host is touched; an unhealthy revision
 *          puts the previous one back with its own names and fails; `rollbackCompose` steps back one good revision
 *          each time and refuses when there is none; no value is ever logged or kept by the host. Also checks that
 *          `composeStackPlanOf` gives one revision for one runway, and `composeStackPlansOf` refuses an unknown stack.
 * Boundary: test only; the memory drivers, never SSH, never a real vault, never the ops box.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173; STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { composeStackRoot } from "#core/functions/__tests__/fixtures/compose-stack-root.fixture";
import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { MemoryComposeHostDriver } from "#node/drivers/memory-compose-host.driver";
import { MemoryTunnelIngressDriver } from "#node/drivers/memory-tunnel-ingress.driver";
import { MemoryVaultReaderDriver } from "#node/drivers/memory-vault-reader.driver";
import { MemoryVaultWriterDriver } from "#node/drivers/memory-vault-writer.driver";
import { composeStackPlanOf } from "#node/functions/compose-stack-plan-of.function";
import { composeStackPlansOf } from "#node/functions/compose-stack-plans-of.function";
import { deployCompose } from "#node/functions/deploy-compose.function";
import { rollbackCompose } from "#node/functions/rollback-compose.function";

/** The vault folder the fixture reads. */
const FOLDER = "figentra-os/staging:/runtime/zitadel";

/** Where ZITADEL writes its first-instance token, and a placeholder for it. */
const PAT_FILE = "/machinekey/pat";
const PAT = "placeholder-first-instance-token";

/** Placeholder values; the tests prove none of them is ever logged. */
const VALUES = {
  ZITADEL_MASTERKEY: "placeholder-masterkey-32-bytes!!",
  ZITADEL_DB_PASSWORD: "placeholder-db",
};

/** The plan of the fixture after `change`. */
const planOf = (change?: Parameters<typeof composeStackRoot>[0]) =>
  composeStackPlanOf(composeStackRoot(change), "zitadel", "staging");

/** A changed runway: one more Postgres setting, so a new revision. */
const changed = () =>
  planOf(({ zitadel }) => {
    (zitadel.services["postgres"] as Record<string, unknown>)["memory"] = "768m";
  });

/** A plan that keeps two revisions, with Postgres given `memory`. */
const keepTwo = (memory: string) =>
  planOf(({ zitadel }) => {
    zitadel["keep"] = 2;
    (zitadel.services["postgres"] as Record<string, unknown>)["memory"] = memory;
  });

/** Fresh memory ports and a log that collects every line. */
function ports(values: Record<string, string> = VALUES) {
  const host = new MemoryComposeHostDriver();
  // ZITADEL's first start writes its first-instance token; the placeholder stands in for it.
  host.files.set(`stackra-zitadel-staging:zitadel:${PAT_FILE}`, `${PAT}\n`);
  const vault = Object.assign(new MemoryVaultReaderDriver(), { folders: { [FOLDER]: values } });
  const writer = new MemoryVaultWriterDriver();
  const ingress = new MemoryTunnelIngressDriver();
  const lines: string[] = [];
  return {
    host,
    vault,
    writer,
    ingress,
    lines,
    deps: { host, vault, writer, ingress, apply: true, log: (line: string) => lines.push(line) },
  };
}

describe("composeStackPlanOf", () => {
  it("gives one revision for one runway and a new one for a change", () => {
    const plan = planOf();
    expect(plan.revision).toMatch(/^[\da-f]{12}$/);
    expect(planOf().revision).toBe(plan.revision);
    expect(changed().revision).not.toBe(plan.revision);
    expect(plan.compose).toContain("name: stackra-zitadel-staging");
    expect(plan.compose).not.toContain("placeholder");
  });

  it("refuses a stack the environment does not run", () => {
    expect(() => composeStackPlansOf(composeStackRoot(), "staging", ["vault"])).toThrow(
      "runs no Compose stack vault",
    );
    expect(composeStackPlansOf(composeStackRoot(), "staging").map(({ stack }) => stack)).toEqual([
      "zitadel",
    ]);
  });
});

describe("deployCompose", () => {
  it("prints names only and touches nothing without apply", async () => {
    const { host, vault, ingress, lines } = ports();
    const result = await deployCompose(planOf(), {
      host,
      vault,
      ingress,
      log: (line) => lines.push(line),
    });
    expect(result).toMatchObject({ applied: false, changed: false });
    expect(vault.asked).toEqual([]);
    expect(host.stacks.size).toBe(0);
    expect(lines).toContain(`  secret ZITADEL_MASTERKEY from ${FOLDER}`);
    expect(lines).toContain(
      "  ingress id.staging.figentra.com -> http://zitadel-staging:8080 (HTTP/2 origin)",
    );
  });

  it("stores, ups and records the first revision and holds the tunnel route", async () => {
    const { host, ingress, writer, lines, deps } = ports();
    const plan = planOf();
    const result = await deployCompose(plan, deps);
    expect(result).toEqual({
      stack: "zitadel",
      environment: "staging",
      revision: plan.revision,
      previous: null,
      changed: true,
      applied: true,
      outputs: ["STACKRA_ZITADEL_BOOTSTRAP_TOKEN"],
      written: ["STACKRA_ZITADEL_BOOTSTRAP_TOKEN"],
    });
    // The first-instance token went into the stack's vault folder by name, for the identity stage.
    expect(writer.names).toEqual([`${FOLDER}/STACKRA_ZITADEL_BOOTSTRAP_TOKEN`]);
    expect(await host.state(plan)).toEqual({ current: plan.revision, history: [plan.revision] });
    expect(host.ups).toEqual([
      {
        project: "stackra-zitadel-staging",
        revision: plan.revision,
        names: ["ZITADEL_DB_PASSWORD", "ZITADEL_MASTERKEY"],
      },
    ]);
    expect(ingress.routes.get("id.staging.figentra.com")?.http2Origin).toBe(true);
    // No value ever reaches a line.
    for (const value of [...Object.values(VALUES), PAT])
      expect(lines.join("\n")).not.toContain(value);
  });

  it("changes nothing on a re-apply of the same runway", async () => {
    const { host, deps } = ports();
    await deployCompose(planOf(), deps);
    const again = await deployCompose(planOf(), deps);
    expect(again).toMatchObject({ changed: false, previous: again.revision });
    expect((await host.state(planOf())).history).toEqual([again.revision]);
  });

  it("records a changed runway as a new revision after the old one", async () => {
    const { host, deps } = ports();
    const first = await deployCompose(planOf(), deps);
    const second = await deployCompose(changed(), deps);
    expect(second).toMatchObject({ changed: true, previous: first.revision });
    expect((await host.state(changed())).history).toEqual([first.revision, second.revision]);
  });

  it("keeps only `keep` revisions on the host", async () => {
    const { host, deps } = ports();
    for (const memory of ["256m", "384m", "512m"]) await deployCompose(keepTwo(memory), deps);
    const stack = host.stacks.get("stackra-zitadel-staging");
    expect(stack?.history).toHaveLength(2);
    expect(stack?.revisions.size).toBe(2);
  });

  it("keeps an output the vault already holds, and refuses one no service wrote", async () => {
    const kept = ports({ ...VALUES, STACKRA_ZITADEL_BOOTSTRAP_TOKEN: "held" });
    expect(await deployCompose(planOf(), kept.deps)).toMatchObject({ written: [] });
    expect(kept.writer.names).toEqual([]);
    const missing = ports();
    missing.host.files.clear();
    await expect(deployCompose(planOf(), missing.deps)).rejects.toThrow(
      `zitadel wrote no ${PAT_FILE} for STACKRA_ZITADEL_BOOTSTRAP_TOKEN`,
    );
  });

  it("refuses a stack with outputs and no vault writer before the host is touched", async () => {
    const { host, deps } = ports();
    await expect(deployCompose(planOf(), { ...deps, writer: undefined })).rejects.toThrow(
      "pass a vault writer",
    );
    expect(host.stacks.size).toBe(0);
  });

  it("refuses a missing vault name before the host is touched", async () => {
    const { host, deps } = ports({ ZITADEL_MASTERKEY: "placeholder" });
    await expect(deployCompose(planOf(), deps)).rejects.toThrow(
      `the vault holds no ZITADEL_DB_PASSWORD at ${FOLDER}`,
    );
    expect(host.stacks.size).toBe(0);
  });

  it("puts the previous revision back when the new one is not healthy, and fails", async () => {
    const { host, deps } = ports();
    const first = await deployCompose(planOf(), deps);
    const next = changed();
    host.unhealthy.add(next.revision);
    const failure = deployCompose(next, deps);
    await expect(failure).rejects.toThrow(RunwayComposeFailedError);
    await expect(failure).rejects.toThrow(`revision ${first.revision} runs again`);
    const stack = host.stacks.get("stackra-zitadel-staging");
    expect(stack?.running).toBe(first.revision);
    expect(stack?.current).toBe(first.revision);
    expect(host.ups.map(({ revision }) => revision)).toEqual([
      first.revision,
      next.revision,
      first.revision,
    ]);
  });

  it("fails with nothing to roll back to on an unhealthy first apply", async () => {
    const { host, deps } = ports();
    host.unhealthy.add(planOf().revision);
    await expect(deployCompose(planOf(), deps)).rejects.toThrow(
      "no earlier revision to roll back to",
    );
    expect((await host.state(planOf())).current).toBeNull();
  });
});

describe("rollbackCompose", () => {
  it("steps back one good revision each time", async () => {
    const { host, deps } = ports();
    const plans = ["256m", "384m", "512m"].map((memory) =>
      planOf(({ zitadel }) => {
        (zitadel.services["postgres"] as Record<string, unknown>)["memory"] = memory;
      }),
    );
    for (const plan of plans) await deployCompose(plan, deps);
    const [oldest, middle, newest] = plans.map(({ revision }) => revision);
    expect(await rollbackCompose(planOf(), deps)).toMatchObject({
      revision: middle,
      previous: newest,
    });
    expect(await rollbackCompose(planOf(), deps)).toMatchObject({
      revision: oldest,
      previous: middle,
    });
    await expect(rollbackCompose(planOf(), deps)).rejects.toThrow(RunwayUnresolvedError);
    expect(host.stacks.get("stackra-zitadel-staging")?.running).toBe(oldest);
  });

  it("starts the live revision again when the earlier one is not healthy", async () => {
    const { host, deps } = ports();
    const first = await deployCompose(planOf(), deps);
    const second = await deployCompose(changed(), deps);
    host.unhealthy.add(first.revision);
    await expect(rollbackCompose(planOf(), deps)).rejects.toThrow(
      `revision ${second.revision} runs again`,
    );
    expect(host.stacks.get("stackra-zitadel-staging")).toMatchObject({
      current: second.revision,
      running: second.revision,
    });
  });

  it("prints what it would do without apply", async () => {
    const { host, deps } = ports();
    await deployCompose(planOf(), deps);
    await deployCompose(changed(), deps);
    const ups = host.ups.length;
    const result = await rollbackCompose(planOf(), { ...deps, apply: false });
    expect(result.applied).toBe(false);
    expect(host.ups).toHaveLength(ups);
  });
});
