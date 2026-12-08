/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwaySecretsStoreCheckCommand` on the console, in a temporary repository whose root runway
 *          binds two Secrets Store secrets: a vault listing with a trailing dot, an upper-case name and a missing
 *          required secret fails with exit 1 and names each; a complete listing passes; without `--names` the
 *          runway's own names are checked and the command says the vault was not; `vaultNamesOf` keeps a trailing
 *          dot or space and skips blanks and comments. Per environment (STA-3796): `--environment production`
 *          requires production's names alone, without it a `{environment}` name requires each deployed environment's,
 *          and an unknown environment is refused.
 * Boundary: test only; the names file is read through the command's `readNames` field, so no vault is touched.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 8); STA-3698; STA-3796.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { RunwaySecretsStoreCheckCommand } from "#node/commands/runway-secrets-store-check.command";
import { vaultNamesOf } from "#node/functions/vault-names-of.function";

/** A root runway whose `platform` Worker binds two store secrets. */
const ROOT_RUNWAY = `version: 3
project: acme
targets:
  cloudflare-workers:
    members:
      platform:
        path: workers/platform
        smoke:
          - url: https://platform.example.test/health
        service:
          secretsStore:
            storeId: PLATFORM_SECRETS_STORE_ID
            secrets:
              OPS_STAFF_EMAILS: agentic_ops_staff_emails
              REVIEW_SIGNIN_CODE: agentic_review_signin_code
`;

/**
 * Runs the command in a fresh repository whose root runway is `runway`, the names file answered by `names`
 * (undefined: no file passed).
 */
async function run(names: string | undefined, runway = ROOT_RUNWAY, extra: string[] = []) {
  const cwd = mkdtempSync(join(tmpdir(), "runway-store-check-"));
  writeFileSync(join(cwd, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(cwd, "runway.yaml"), runway);
  const read: string[] = [];
  class Check extends RunwaySecretsStoreCheckCommand {
    override readNames = (path: string) => {
      read.push(path);
      return names ?? "";
    };
  }
  const argv = names === undefined ? [] : ["--names", "vault-names.txt"];
  const result = await runCommandForTest([Check], ["secrets:store-check", ...argv, ...extra], {
    cwd,
  });
  return { result, read, cwd, output: result.stdout + result.stderr };
}

describe(RunwaySecretsStoreCheckCommand, () => {
  /** The Tanel launch faults together: each is named and the sync must not run. */
  it("fails on a trailing dot, an upper-case name and a missing required secret, naming each", async () => {
    const { result, read, cwd, output } = await run("agentic_ops_staff_emails.\nAgentic_Extra\n");
    expect(result.exitCode).toBe(1);
    expect(read).toEqual([join(cwd, "vault-names.txt")]);
    expect(output).toContain('invalid name "agentic_ops_staff_emails."');
    expect(output).toContain('invalid name "Agentic_Extra"');
    expect(output).toContain(
      "missing agentic_ops_staff_emails: platform binds it as OPS_STAFF_EMAILS",
    );
    expect(output).toContain(
      "missing agentic_review_signin_code: platform binds it as REVIEW_SIGNIN_CODE",
    );
    expect(output).toContain("do not run the sync until each is fixed");
  });

  /** A vault folder holding every required name under a valid name passes. */
  it("passes a vault that holds every required secret", async () => {
    const { result, output } = await run(
      "# tanel-prod /cloudflare/workers\nagentic_ops_staff_emails\nagentic_review_signin_code\n\n",
    );
    expect(result.exitCode).toBe(0);
    expect(output).toContain("secrets store preflight passed: 2 required, 2 vault names checked");
  });

  /**
   * A store name in the runway that breaks the rule makes the Workers target unparseable: the check fails, naming the
   * path, instead of passing with no required secret read (review of STA-3698).
   */
  it("fails, naming the path, when the runway's Workers target does not parse", async () => {
    const broken = ROOT_RUNWAY.replace(
      "REVIEW_SIGNIN_CODE: agentic_review_signin_code",
      "REVIEW_SIGNIN_CODE: agentic_review_signin_code.",
    );
    const { result, output } = await run(
      "agentic_ops_staff_emails\nagentic_review_signin_code\n",
      broken,
    );
    expect(result.exitCode).toBe(1);
    expect(output).toContain(
      "targets.cloudflare-workers.members.platform.service.secretsStore.secrets.REVIEW_SIGNIN_CODE",
    );
    expect(output).toContain("does not parse");
    expect(output).not.toContain("preflight passed");
  });

  /** Without a listing the runway's names pass the rule, and the output says the vault was not checked. */
  it("checks the runway's names alone and says the vault was not checked without --names", async () => {
    const { result, read, output } = await run(undefined);
    expect(result.exitCode).toBe(0);
    expect(read).toEqual([]);
    expect(output).toContain("the vault was not checked");
  });
});

/** The root runway with the platform Worker's store names per environment (STA-3796). */
const PER_ENVIRONMENT = ROOT_RUNWAY.replace(
  "OPS_STAFF_EMAILS: agentic_ops_staff_emails",
  "OPS_STAFF_EMAILS: agentic_{environment}_ops_staff_emails",
);

describe("RunwaySecretsStoreCheckCommand per environment (STA-3796)", () => {
  it("requires production's names alone with --environment production", async () => {
    const { result, output } = await run(
      "agentic_production_ops_staff_emails\nagentic_review_signin_code\n",
      PER_ENVIRONMENT,
      ["--environment", "production"],
    );
    expect(result.exitCode).toBe(0);
    expect(output).toContain("2 required in production, 2 vault names checked");
  });

  it("requires every deployed environment's name without --environment, naming the environment", async () => {
    const { result, output } = await run(
      "agentic_production_ops_staff_emails\nagentic_review_signin_code\n",
      PER_ENVIRONMENT,
    );
    expect(result.exitCode).toBe(1);
    expect(output).toContain(
      "missing agentic_staging_ops_staff_emails: platform binds it as OPS_STAFF_EMAILS in staging",
    );
  });

  it("refuses an environment Runway does not know", async () => {
    const { result, output } = await run(undefined, PER_ENVIRONMENT, ["--environment", "prod"]);
    expect(result.exitCode).toBe(1);
    expect(output).toContain("--environment prod is not a runway environment");
  });
});

describe(vaultNamesOf, () => {
  /** Nothing but the line end is trimmed: a trailing dot or space is the vault's real name and must fail. */
  it("keeps a trailing dot or space and skips blank lines and comments", () => {
    expect(vaultNamesOf("a_name.\r\nb_name \n\n  # comment\nc_name")).toEqual([
      "a_name.",
      "b_name ",
      "c_name",
    ]);
  });
});
