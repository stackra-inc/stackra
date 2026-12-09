/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayComposeDeployCommand` (STA-3856 gap G1) with memory drivers, from a temporary
 *          repository whose root runway holds the ZITADEL stack fixture: with no switch it prints names and touches
 *          nothing; `--apply` deploys, records the revision and writes the
 *          first-instance token into the vault by name; a second `--apply` changes nothing; `--rollback` puts
 *          the previous revision back; `--stack` refuses an unknown stack; two switches together are refused.
 * Boundary: test only; the memory host, vault and ingress drivers, never SSH, never a real vault or host.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { stringify } from "yaml";

import { COMPOSE_STACK_TARGETS } from "#core/functions/__tests__/fixtures/compose-stack-root.fixture";
import { RunwayComposeDeployCommand } from "#node/commands/runway-compose-deploy.command";
import { MemoryComposeHostDriver } from "#node/drivers/memory-compose-host.driver";
import { MemoryTunnelIngressDriver } from "#node/drivers/memory-tunnel-ingress.driver";
import { MemoryVaultReaderDriver } from "#node/drivers/memory-vault-reader.driver";
import { MemoryVaultWriterDriver } from "#node/drivers/memory-vault-writer.driver";

/** The root runway with the fixture's Compose stacks. */
const rootOf = (postgresMemory = "512m"): string => {
  const compose = structuredClone(COMPOSE_STACK_TARGETS);
  compose.stacks.zitadel.services.postgres.memory = postgresMemory;
  return stringify({
    version: 3,
    project: "os",
    environments: { staging: {} },
    targets: { compose },
  });
};

let repository = "";

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), "runway-compose-deploy-command-"));
  writeFileSync(join(repository, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(repository, "runway.yaml"), rootOf());
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

/** One host, vault and ingress shared by the runs of a test. */
function memory() {
  const host = new MemoryComposeHostDriver();
  host.files.set("stackra-zitadel-staging:zitadel:/machinekey/pat", "placeholder-token");
  return {
    host,
    writer: new MemoryVaultWriterDriver(),
    vault: Object.assign(new MemoryVaultReaderDriver(), {
      folders: {
        "figentra-os/staging:/runtime/zitadel": {
          ZITADEL_MASTERKEY: "placeholder-masterkey",
          ZITADEL_DB_PASSWORD: "placeholder-db",
        },
      },
    }),
    ingress: new MemoryTunnelIngressDriver(),
  };
}

/** Runs the command with the memory drivers. */
async function run(argv: readonly string[], ports: ReturnType<typeof memory>) {
  class Deploy extends RunwayComposeDeployCommand {
    override host = ports.host;

    override vault = ports.vault;

    override ingress = ports.ingress;

    override writer = ports.writer;
  }
  const result = await runCommandForTest([Deploy], ["compose:deploy", ...argv], {
    cwd: repository,
  });
  return { result, output: result.stdout + result.stderr };
}

describe(RunwayComposeDeployCommand, () => {
  it("prints names and touches nothing without a switch", async () => {
    const ports = memory();
    const { result, output } = await run(["staging"], ports);
    expect(result.exitCode).toBe(0);
    expect(output).toContain("compose stack zitadel (staging) -> ssh-ops.figentra.com:");
    expect(output).toContain("names only");
    expect(ports.vault.asked).toEqual([]);
    expect(ports.host.stacks.size).toBe(0);
  });

  it("deploys with --apply, and a second --apply changes nothing", async () => {
    const ports = memory();
    const first = await run(["staging", "--apply"], ports);
    expect(first.result.exitCode).toBe(0);
    expect(ports.host.stacks.get("stackra-zitadel-staging")?.current).toMatch(/^[\da-f]{12}$/);
    expect(ports.writer.names).toEqual([
      "figentra-os/staging:/runtime/zitadel/STACKRA_ZITADEL_BOOTSTRAP_TOKEN",
    ]);
    const second = await run(["staging", "--apply", "--stack", "zitadel"], ports);
    expect(second.output).toContain("nothing changed");
    expect(first.output + second.output).not.toContain("placeholder");
  });

  it("puts the previous revision back with --rollback", async () => {
    const ports = memory();
    await run(["staging", "--apply"], ports);
    const first = ports.host.stacks.get("stackra-zitadel-staging")?.current;
    writeFileSync(join(repository, "runway.yaml"), rootOf("768m"));
    await run(["staging", "--apply"], ports);
    const { result } = await run(["staging", "--rollback"], ports);
    expect(result.exitCode).toBe(0);
    expect(ports.host.stacks.get("stackra-zitadel-staging")?.current).toBe(first);
  });

  it("refuses an unknown stack and two switches together", async () => {
    const ports = memory();
    expect((await run(["staging", "--stack", "vault"], ports)).output).toContain(
      "runs no Compose stack vault",
    );
    const both = await run(["staging", "--apply", "--rollback"], ports);
    expect(both.result.exitCode).not.toBe(0);
    expect(both.output).toContain("use one of --names, --apply and --rollback");
  });
});
