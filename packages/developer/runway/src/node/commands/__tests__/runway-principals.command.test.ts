/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayPrincipalsCommand` on the console (STA-3586): without `--apply` it reads the
 *          repository's runways and prints each principal and what each member accepts, calling no driver; with
 *          `--apply` (the CI proof answered by the test) it provisions through its drivers, prints each receiver's rows
 *          as YAML and, with `--write`, puts them in the member's runway.yaml; `--write` or `--rotate` without
 *          `--apply` is refused.
 * Boundary: test only; a temporary repository on disk and the memory drivers, so nothing reaches ZITADEL or wrangler.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506 (decision 8); STA-3586.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RunwayPrincipalsCommand } from "#node/commands/runway-principals.command";
import { MemoryServiceAccountsDriver } from "#node/drivers/memory-service-accounts.driver";
import { MemoryVaultWriterDriver } from "#node/drivers/memory-vault-writer.driver";

/** The root runway: payments calls on Workers in production, the ledger accepts it. */
const ROOT = `version: 3
project: pay
environments:
  production:
    destinations: { services: cloudflare-workers }
targets:
  cloudflare-workers:
    members:
      payments: { service: {} }
resources:
  pay-payments:
    kind: service_principal
    key: pay.payments
    id: svc_01JA0000000000000000000018
    caller: payments
`;

let repository = "";

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), "runway-principals-command-"));
  writeFileSync(join(repository, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(repository, "runway.yaml"), ROOT);
  for (const [member, body] of [
    ["payments", "version: 3\nenvironments: {}\n"],
    ["payments_ledger", "version: 3\nuses: [pay-payments]\nenvironments: {}\n"],
  ] as const) {
    mkdirSync(join(repository, "services", member), { recursive: true });
    writeFileSync(join(repository, "services", member, "runway.yaml"), body);
  }
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

/** Runs the command with memory drivers and the CI proof answered. */
async function run(argv: readonly string[]) {
  const accounts = new MemoryServiceAccountsDriver();
  const secrets = new MemoryVaultWriterDriver();
  class Principals extends RunwayPrincipalsCommand {
    override accounts = accounts;

    override secrets = secrets;

    override ci = true;
  }
  const result = await runCommandForTest([Principals], ["principals", ...argv], {
    cwd: repository,
  });
  return { result, accounts, secrets, output: result.stdout + result.stderr };
}

describe(RunwayPrincipalsCommand, () => {
  it("prints the plan and calls nothing without --apply", async () => {
    const { result, accounts, secrets, output } = await run(["production"]);

    expect(result.exitCode).toBe(0);
    expect(output).toContain(
      "pay.payments (svc_01JA0000000000000000000018): account svc.pay.payments.production, key in Worker payments-production as IDENTITY_SERVICE_ACCOUNT_KEY",
    );
    expect(output).toContain("payments_ledger accepts pay-payments");
    expect([accounts.calls, secrets.names]).toEqual([[], []]);
  });

  it("provisions, prints the rows and writes them with --apply --write", async () => {
    const { result, secrets, output } = await run(["production", "--apply", "--write"]);

    expect(result.exitCode).toBe(0);
    expect(secrets.names).toEqual(["payments-production/IDENTITY_SERVICE_ACCOUNT_KEY"]);
    expect(output).toContain("payments_ledger: environments.production.config:");
    expect(output).toContain("wrote services/payments_ledger/runway.yaml");
    expect(
      readFileSync(join(repository, "services/payments_ledger/runway.yaml"), "utf8"),
    ).toContain("identity.service_principals");
  });

  it("refuses --write or --rotate without --apply", async () => {
    for (const flag of ["--write", "--rotate"]) {
      const { result, output } = await run(["production", flag]);
      expect(result.exitCode).not.toBe(0);
      expect(output).toContain("--write and --rotate need --apply");
    }
  });
});
