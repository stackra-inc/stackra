/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayUpCommand` on the console (STA-3856), in a temporary product repository whose root
 *          runway gives the API gateway a staging host: `--names` lists the DNS record and the smoke URLs and writes no
 *          state; a run stops at the DNS stage with exit 3 and the exact record, a rerun with `--dns-applied` goes on to
 *          the smoke over the memory probe, and a later run finds the same records already applied; production is
 *          refused without `--confirm os-production`; a `--product` that is not the repository's, a stage flag that
 *          names no stage and `--confirm` outside production are usage errors; with the built stages, the first
 *          placeholder (`runner`, G6) stops the run with "not available in this version" and the file driver keeps the
 *          resume file under `.stackra/runway-up/`.
 * Boundary: test only; fake stages, the memory probe and a temporary folder: nothing reaches a cloud, vault, DNS or IdP.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506 (decision 8); STA-3856.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { CommandIo } from "@stackra/console";
import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import { RunwayUpCommand } from "#node/commands/runway-up.command";
import { MemoryGatewayProbeDriver } from "#node/drivers/memory-gateway-probe.driver";
import { MemoryRunwayUpStateStoreDriver } from "#node/drivers/memory-runway-up-state-store.driver";

/** The root runway: the OS on Workers, its gateway on api.os.staging.figentra.com in staging. */
const ROOT = `version: 3
project: os
environments:
  staging:
    destinations: { services: cloudflare-workers }
  production:
    destinations: { services: cloudflare-workers }
targets:
  cloudflare-workers:
    gateway:
      name: os-gateway-{environment}
      environments:
        staging:
          customDomains: [api.os.staging.figentra.com]
    members:
      identity: { path: services/identity, service: {} }
`;

/** The exact line the DNS stage prints for the gateway's host. */
const RECORD =
  "Workers Custom Domain api.os.staging.figentra.com → os-gateway-staging (proxied) [gateway]";

let repository = "";

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), "runway-up-command-"));
  writeFileSync(join(repository, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(repository, "runway.yaml"), ROOT);
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

/** A passing fake stage that records its apply. */
function fake(name: RunwayUpStageName, applied: string[]): RunwayUpStage {
  return {
    name,
    title: `the ${name} stage`,
    available: true,
    plan: async () => [`${name}-thing`],
    apply: async () => {
      applied.push(name);
      return { status: "done", detail: "ok" };
    },
    verify: async () => ({ status: "done", detail: "" }),
  };
}

/** The stages faked, but for the real `dns` and `smoke`. */
const FAKED: readonly RunwayUpStageName[] = [
  "runner",
  "vault",
  "secrets",
  "compose",
  "identity",
  "data",
  "resources",
  "principals",
  "secrets-sync",
  "deploy",
];

/** A harness: one memory store and probe kept across runs, as one checkout keeps its resume file. */
function harness(fakes = true) {
  const store = new MemoryRunwayUpStateStoreDriver();
  const probe = new MemoryGatewayProbeDriver();
  const applied: string[] = [];
  class Up extends RunwayUpCommand {
    override probe = probe;

    override store = fakes ? store : undefined;

    override overrides(_io: CommandIo): Partial<Record<RunwayUpStageName, RunwayUpStage>> {
      return fakes ? Object.fromEntries(FAKED.map((name) => [name, fake(name, applied)])) : {};
    }
  }
  const run = async (argv: readonly string[]) => {
    const result = await runCommandForTest([Up], ["up", ...argv], { cwd: repository });
    return { result, output: result.stdout + result.stderr };
  };
  return { run, store, probe, applied };
}

describe(RunwayUpCommand, () => {
  it("lists names only with --names, and writes no state", async () => {
    const { run, store, applied } = harness();
    const { result, output } = await run(["staging", "--product", "os", "--names"]);

    expect(result.exitCode).toBe(0);
    expect(output).toContain(RECORD);
    expect(output).toContain("https://api.os.staging.figentra.com/healthz");
    expect(output).toContain("https://api.os.staging.figentra.com/readyz");
    expect(output).toContain("data-thing");
    expect(output).toContain("plan (names only, nothing changed)");
    expect(applied).toEqual([]);
    expect(store.writes).toHaveLength(0);
  });

  it("stops at DNS for the owner, resumes with --dns-applied, and smokes through the gateway", async () => {
    const { run, store, probe, applied } = harness();
    const first = await run(["staging", "--product", "os"]);

    expect(first.result.exitCode).toBe(3);
    expect(first.output).toContain("DNS is owner-only");
    expect(first.output).toContain(RECORD);
    expect(first.output).toContain("stopped at dns (exit 3)");
    expect(applied).toEqual(["runner", "vault", "secrets"]);
    expect(store.states.get("os-staging")?.stoppedAt).toBe("dns");

    probe.statuses.set("https://api.os.staging.figentra.com/healthz", 200);
    probe.statuses.set("https://api.os.staging.figentra.com/readyz", 200);
    applied.length = 0;
    const second = await run(["staging", "--product", "os", "--dns-applied"]);

    expect(second.result.exitCode).toBe(0);
    expect(applied[0]).toBe("compose");
    expect(applied.at(-1)).toBe("deploy");
    expect(probe.asked).toEqual([
      "https://api.os.staging.figentra.com/healthz",
      "https://api.os.staging.figentra.com/readyz",
    ]);
    expect(second.output).toContain("runway up os staging: done");
    expect(store.states.get("os-staging")?.stoppedAt).toBeUndefined();

    // A later full run finds the same records already applied and does not stop again.
    const third = await run(["staging", "--product", "os"]);
    expect(third.result.exitCode).toBe(0);
    expect(third.output).toContain("applied by the owner (unchanged since)");
  });

  it("refuses production without the owner's --confirm os-production", async () => {
    const { run, applied } = harness();
    const refused = await run(["production", "--product", "os"]);

    expect(refused.result.exitCode).not.toBe(0);
    expect(refused.output).toContain("production needs the owner's confirmation");
    expect(applied).toEqual([]);

    const confirmed = await run(["production", "--product", "os", "--confirm", "os-production"]);
    // Production has no API host in this runway, so the DNS and smoke stages are skipped.
    expect(confirmed.result.exitCode).toBe(0);
    expect(applied).toContain("deploy");
  });

  it("refuses another repository's product, a stage that does not exist and --confirm outside production", async () => {
    const { run } = harness();

    expect((await run(["staging", "--product", "billing"])).result.exitCode).toBe(2);
    expect(
      (await run(["staging", "--product", "os", "--from", "everything"])).result.exitCode,
    ).toBe(2);
    expect(
      (await run(["staging", "--product", "os", "--confirm", "os-staging"])).result.exitCode,
    ).toBe(2);
    expect((await run(["staging"])).result.exitCode).toBe(2);
  });

  it("stops at the first placeholder with the built stages and keeps the resume file on disk", async () => {
    const { run } = harness(false);
    const { result, output } = await run(["staging", "--product", "os"]);

    expect(result.exitCode).toBe(1);
    expect(output).toContain("not available in this version");
    expect(output).toContain("stopped at runner (exit 1)");
    const file = join(repository, ".stackra", "runway-up", "os-staging.json");
    expect(existsSync(file)).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8"))).toMatchObject({
      version: 1,
      product: "os",
      environment: "staging",
      stoppedAt: "runner",
    });
  });
});
