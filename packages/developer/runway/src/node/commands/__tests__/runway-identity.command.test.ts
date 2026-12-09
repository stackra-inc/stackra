/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayIdentityCommand` on the console (STA-3856): `plan` reads the root runway's
 *          `providers.zitadel` and prints the plan without a call; `apply --write` bootstraps through the memory IdP,
 *          writes the issued values into the vault by name (the vault environments of the root runway's `vault` section,
 *          plus a consumer's folder) and replaces the instance's project-id references in
 *          `runway.yaml`, keeping its comments and the other instance's reference; an unknown action, and `--rotate` or
 *          `--write` with `plan`, are refused.
 * Boundary: test only; a temporary repository, the memory IdP and the memory vault (names only) stand in for ZITADEL
 *           and the vault, and the CI proof is answered.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173; STA-3856.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RunwayIdentityCommand } from "#node/commands/runway-identity.command";
import { MemoryIdentityProviderAdminDriver } from "#node/drivers/memory-identity-provider-admin.driver";
import { MemoryVaultWriterDriver } from "#node/drivers/memory-vault-writer.driver";

/** The root runway: two instances, the bootstrap, and the retired Pulumi references. */
const ROOT = `version: 3
project: os
vault:
  project: acme-platform
providers:
  zitadel:
    instances:
      nonprod: { domain: id.staging.acme.example, environments: [dev, preview, staging] }
      prod: { domain: id.acme.example, environments: [production] }
    bootstrap:
      org: Acme
      project: acme-platform
      apps:
        console:
          kind: bff
          redirectUris: { staging: ["https://console.staging.acme.example/auth/callback"] }
      vault:
        staging: [{ project: acme-billing, names: [STACKRA_BEARER_AUDIENCE] }]
environments:
  staging:
    defaults:
      service:
        config:
          app.bearer:
            # the nonprod project
            audience: ref:identity.projectId.nonprod
  production:
    defaults:
      service:
        config:
          app.bearer:
            audience: ref:identity.projectId.prod
`;

let repository = "";

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), "runway-identity-command-"));
  writeFileSync(join(repository, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(repository, "runway.yaml"), ROOT);
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

/** Runs the command with memory drivers and the CI proof answered. */
async function run(argv: readonly string[]) {
  const idp = new MemoryIdentityProviderAdminDriver();
  const vault = new MemoryVaultWriterDriver();
  class Identity extends RunwayIdentityCommand {
    override idp = idp;

    override vault = vault;

    override ci = true;
  }
  const result = await runCommandForTest([Identity], ["identity", ...argv], { cwd: repository });
  return { result, idp, vault, output: result.stdout + result.stderr };
}

describe(RunwayIdentityCommand, () => {
  it("prints the plan and calls nothing with plan", async () => {
    const { result, idp, vault, output } = await run(["plan", "staging"]);

    expect(result.exitCode).toBe(0);
    expect(output).toContain("staging: ZITADEL instance nonprod (https://id.staging.acme.example)");
    expect(output).toContain(
      "app console (bff): 1 callback(s), client secret under IDENTITY_BFF_CLIENT_SECRET",
    );
    expect([idp.calls, vault.names]).toEqual([[], []]);
  });

  it("bootstraps, writes the values by name and the project id into runway.yaml with apply --write", async () => {
    const { result, vault, output } = await run(["apply", "staging", "--write"]);

    expect(result.exitCode).toBe(0);
    // The product's own /runtime in each vault environment nonprod serves (dev; staging, which preview shares), and
    // the consumer's folder with the one name it takes.
    expect(vault.names).toEqual([
      "acme-platform/dev:/runtime/STACKRA_BEARER_AUDIENCE",
      "acme-platform/staging:/runtime/STACKRA_BEARER_AUDIENCE",
      "acme-billing/staging:/runtime/STACKRA_BEARER_AUDIENCE",
      "acme-platform/dev:/runtime/IDENTITY_BFF_CLIENT_SECRET",
      "acme-platform/staging:/runtime/IDENTITY_BFF_CLIENT_SECRET",
      "acme-platform/dev:/runtime/IDENTITY_IDP_ADMIN_TOKEN",
      "acme-platform/staging:/runtime/IDENTITY_IDP_ADMIN_TOKEN",
    ]);
    expect(output).toContain("wrote the project id into runway.yaml (1 value)");
    expect(output).not.toMatch(/memory-(secret|token)/);
    const file = readFileSync(join(repository, "runway.yaml"), "utf8");
    expect(file).toContain("# the nonprod project\n            audience: project-2");
    expect(file).toContain("audience: ref:identity.projectId.prod");
  });

  it("refuses an unknown action, and apply's options with plan", async () => {
    const unknown = await run(["show", "staging"]);
    expect(unknown.result.exitCode).not.toBe(0);
    expect(unknown.output).toContain("runway identity takes plan or apply, not show");
    for (const flag of ["--rotate", "--write"]) {
      const { result, output } = await run(["plan", "staging", flag]);
      expect(result.exitCode).not.toBe(0);
      expect(output).toContain("--rotate, --token-days and --write need apply");
    }
  });
});
