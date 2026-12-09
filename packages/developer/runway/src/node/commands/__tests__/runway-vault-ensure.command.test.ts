/**
 * Stackra file contract:
 * Purpose: unit tests of `runway vault ensure <env>` and `runway secrets ensure <env>` (STA-3858) on the console, in a
 *          temporary repository: `--names` runs the stage as a dry run of its one step and prints the would-create
 *          lines and a count; an unknown environment exits 1 before the stage runs; a runway with no `vault` section
 *          exits 0 and says so; a blocked secret exits 1 naming it.
 * Boundary: test only; the stage is replaced (`stage` field) by `deployVault` over memory drivers, so no vault or
 *           store is touched.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { RunwaySecretsEnsureCommand } from "#node/commands/runway-secrets-ensure.command";
import { RunwayVaultEnsureCommand } from "#node/commands/runway-vault-ensure.command";
import { MemorySecretsStoreDriver } from "#node/drivers/memory-secrets-store.driver";
import { MemoryVaultProvisionerDriver } from "#node/drivers/memory-vault-provisioner.driver";
import { deployVault } from "#node/functions/deploy-vault.function";

/** A product that makes one key and copies one from `os`. */
const RUNWAY = `version: 3
project: billing
environments:
  staging: {}
vault:
  secrets:
    STACKRA_VISITOR_SIGNING_KEY:
      generate: hmac-key
    IDENTITY_LOGIN_DIRECTORY_KEY:
      from:
        project: os
        path: /runtime/platform
`;

/** The vault the stage runs against, and the steps it was asked for. */
const vault = new MemoryVaultProvisionerDriver();
const asked: unknown[] = [];

/** The stage over memory drivers, with the credentials named. */
const stage: typeof deployVault = (options) => {
  asked.push({ steps: options.steps, dryRun: options.dryRun });
  return deployVault(
    {
      ...options,
      env: { INFISICAL_API_URL: "u", INFISICAL_CLIENT_ID: "i", INFISICAL_CLIENT_SECRET: "s" },
    },
    (env) => ({ provisioner: vault, store: new MemorySecretsStoreDriver(), env }),
  );
};

class VaultEnsure extends RunwayVaultEnsureCommand {
  override stage = stage;
}

class SecretsEnsure extends RunwaySecretsEnsureCommand {
  override stage = stage;
}

/** Runs `argv` in a fresh repository whose root runway is `runway`. */
async function run(argv: string[], runway = RUNWAY) {
  const cwd = mkdtempSync(join(tmpdir(), "runway-vault-ensure-"));
  writeFileSync(join(cwd, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(cwd, "runway.yaml"), runway);
  const result = await runCommandForTest([VaultEnsure, SecretsEnsure], argv, { cwd });
  return { result, output: result.stdout + result.stderr };
}

describe(RunwayVaultEnsureCommand, () => {
  it("lists what it would create with --names, writing nothing", async () => {
    asked.length = 0;
    const { result, output } = await run(["vault:ensure", "staging", "--names"]);
    expect(result.exitCode).toBe(0);
    expect(asked).toEqual([{ steps: ["project"], dryRun: true }]);
    expect(output).toContain("project billing: would-create (slug billing)");
    expect(output).toContain("would be created");
    expect(vault.calls).toEqual([]);
  });

  it("refuses an unknown environment before the stage runs", async () => {
    asked.length = 0;
    const { result, output } = await run(["vault:ensure", "prod"]);
    expect(result.exitCode).toBe(1);
    expect(output).toContain("prod is not a runway environment");
    expect(asked).toEqual([]);
  });

  it("says so and exits 0 for a runway with no vault section", async () => {
    const { result, output } = await run(
      ["vault:ensure", "staging"],
      "version: 3\nproject: acme\nenvironments: {}\n",
    );
    expect(result.exitCode).toBe(0);
    expect(output).toContain("declares no vault section");
  });
});

describe(RunwaySecretsEnsureCommand, () => {
  it("exits 1 naming a secret its owner has not made", async () => {
    await run(["vault:ensure", "staging"]);
    asked.length = 0;
    const { result, output } = await run(["secrets:ensure", "staging"]);
    expect(asked).toEqual([{ steps: ["secrets"], dryRun: false }]);
    expect(result.exitCode).toBe(1);
    expect(output).toContain("billing/staging:/runtime/IDENTITY_LOGIN_DIRECTORY_KEY");
    // the visitor key's rotation slot is made too, though the runway declares only the key (STA-3968)
    expect(vault.secretKeys("billing")).toEqual([
      "staging:/runtime/STACKRA_VISITOR_SIGNING_KEY",
      "staging:/runtime/STACKRA_VISITOR_SIGNING_KEY_PREVIOUS",
    ]);
  });
});
