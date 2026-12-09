/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayResourcesCommand` on the console (STA-3856): in a temporary repository with one
 *          generated service (facts on disk) and one hand-written member (a wrangler.jsonc with comments), `apply
 *          --names` prints the plan and calls nothing; `apply` creates through its driver, records the ids under
 *          `.stackra/runway/` and prints each variable; `plan` creates nothing; an unknown action is refused.
 * Boundary: test only; the memory driver and a temporary repository, so nothing reaches Cloudflare.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506 (decision 8); STA-3856.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RunwayResourcesCommand } from "#node/commands/runway-resources.command";
import { MemoryCloudflareResourcesDriver } from "#node/drivers/memory-cloudflare-resources.driver";

/** The root runway: a generated identity service and a hand-written login directory Worker. */
const ROOT = `version: 3
project: os
environments:
  staging:
    destinations: { services: cloudflare-workers }
targets:
  cloudflare-workers:
    members:
      identity:
        path: services/identity
        service:
          kv: { LOGIN_DIRECTORY: LOGIN_DIRECTORY_KV_ID }
      login:
        path: workers/login
        ids: { LOGIN_CACHE_KV_ID: LOGIN_CACHE_PLACEHOLDER }
`;

/** gen's facts of the identity service: one consumed queue and one KV namespace. */
const FACTS = {
  version: 1,
  member: "identity",
  main: "worker.js",
  compatibilityFlags: [],
  queues: [{ name: "identity-jobs", binding: "JOBS", consume: true, carries: "jobs" }],
  crons: [],
  durableObjects: [],
  buckets: [],
  kv: [{ binding: "LOGIN_DIRECTORY" }],
  secrets: [],
  probes: { health: "/healthz", ready: "/readyz" },
  versionProof: {
    binding: "CF_VERSION_METADATA",
    header: "x-stackra-version",
    route: "/-/version",
  },
};

/** The login Worker's own config, with a comment and a trailing comma as wrangler allows. */
const WRANGLER = `{
  // the login directory cache
  "name": "login",
  "kv_namespaces": [{ "binding": "CACHE", "id": "LOGIN_CACHE_PLACEHOLDER" },],
}
`;

let repository = "";

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), "runway-resources-command-"));
  writeFileSync(join(repository, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(repository, "runway.yaml"), ROOT);
  mkdirSync(join(repository, "services/identity/.stackra/worker"), { recursive: true });
  writeFileSync(
    join(repository, "services/identity/.stackra/worker/stackra-worker.json"),
    JSON.stringify(FACTS),
  );
  mkdirSync(join(repository, "workers/login"), { recursive: true });
  writeFileSync(join(repository, "workers/login/wrangler.jsonc"), WRANGLER);
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

/** Runs the command with the memory account. */
async function run(argv: readonly string[]) {
  const account = new MemoryCloudflareResourcesDriver();
  class Resources extends RunwayResourcesCommand {
    override resources = account;

    override env = {};
  }
  const result = await runCommandForTest([Resources], ["resources", ...argv], { cwd: repository });
  return { result, account, output: result.stdout + result.stderr };
}

describe(RunwayResourcesCommand, () => {
  it("prints the plan and calls nothing with --names", async () => {
    const { result, account, output } = await run(["apply", "staging", "--names"]);

    expect(result.exitCode).toBe(0);
    expect(output).toContain("queue staging-identity-jobs: planned for identity");
    expect(output).toContain(
      "queue staging-identity-jobs-dlq: planned for identity (dead letter queue)",
    );
    expect(output).toContain("kv namespace identity-staging-login-directory: planned for identity");
    expect(output).toContain("kv namespace login-staging-cache: planned for login");
    expect(account.calls).toEqual([]);
    expect(existsSync(join(repository, ".stackra/runway"))).toBe(false);
  });

  it("creates what is missing, records the ids and prints the variables", async () => {
    const { result, account, output } = await run(["apply", "staging"]);

    expect(result.exitCode).toBe(0);
    expect(account.calls).toEqual([
      "create queue staging-identity-jobs",
      "create queue staging-identity-jobs-dlq",
      "create kv identity-staging-login-directory",
      "create kv login-staging-cache",
    ]);
    expect(output).toContain("LOGIN_DIRECTORY_KV_ID=kv-1");
    expect(output).toContain("LOGIN_CACHE_KV_ID=kv-2");
    expect(existsSync(join(repository, ".stackra/runway/cloudflare-resources.staging.json"))).toBe(
      true,
    );
  });

  it("creates nothing with plan, and refuses an unknown action", async () => {
    const planned = await run(["plan", "staging"]);
    expect(planned.result.exitCode).toBe(0);
    expect(planned.account.calls).toEqual([]);
    expect(planned.output).toContain("queue staging-identity-jobs: missing for identity");

    const refused = await run(["delete", "staging"]);
    expect(refused.result.exitCode).not.toBe(0);
  });
});
