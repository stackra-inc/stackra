/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareWorkersProviderDriver`: the plan builds, migrates, uploads a version with its secrets, stages it at 0%
 *          and deploys it per member of the target's kind; apply refuses another checkout, unset values and a member
 *          with no smoke check before anything ships, swaps
 *          the placeholder ids for the deploy and restores them (also on failure), sends secrets in a private file only and
 *          records each version; a secret can read another variable; current agrees only when every member serves one
 *          commit; verify retries the smoke checks (with a bearer) against the recorded version; rollback uses the
 *          recorded versions; invalid settings name their runway.yaml path. The STA-2786 block runs the driver against
 *          a fake Cloudflare that routes an override as Cloudflare does (honoured only for a version in the current
 *          deployment), or ignores it: it reproduces the old false pass (a smoke by override before the version is in
 *          the deployment reaches the old version with 200) and shows every smoke step now proves the version. It
 *          also shows current() still names the serving commit after a failed 50% or 100% step, verify of a version
 *          older than the proof falls back to Cloudflare's deployment (header or /-/version 404), a step's smoke is
 *          bounded by stepSmokeAttempts and the job's deadline, and a failed rollback is reported with its cause.
 *          The STA-2860 block shows the deploy log: one line per phase (build, migrations, upload, version id, each
 *          smoke attempt, each rollout step with its percentage and hold, rollback, verify), each command's output
 *          streamed with every secret and the Cloudflare token masked, a failed command's error masked, and standard
 *          error as the default log. The ADR 0542 blocks run a generated service member: the plan exports, migrates by
 *          reference and moves the triggers; apply migrates over the direct URL before the upload (the URL never an
 *          argument or a line), renders the whole config from gen's facts, removes it afterwards, smokes the service
 *          probes on its Custom Domain, keeps the staged rollout when every Durable Object class is live and deploys at
 *          100% when one is new; values are refused before anything ships; current and rollback name the Worker; and
 *          a hand-written member whose last migration tag is live keeps its staged rollout. STA-3827: a private service
 *          (no `public: true`) with its own Custom Domain is refused before plan or apply, never before a rollback, and
 *          a private service is rendered with workers.dev and Preview URLs off and no route. The gateway block: the
 *          gateway plans as a Worker Runway names and configures, ships first with a service binding per routed
 *          service and the API host, and each private service is smoked through it under its mount; a private service
 *          with no gateway host is refused before anything ships; a record from before the gateway rolls back
 *          without touching it.
 * Boundary: test only; the command runner, environment and fetch are fakes, and the member is a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decisions 1 and 3); ADR 0173; STA-1921; ADR 0536; STA-2786;
 *                     STA-2860; ADR 0542; STA-3827.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { HealthStatus } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RunwayDeployFailedError } from "#core/errors/runway-deploy-failed.error";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { DeployTarget } from "#core/types/deploy-target.type";
import { CloudflareWorkersProviderDriver } from "#node/drivers/cloudflare-workers-provider.driver";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { DeployRunways } from "#node/types/deploy-runways.type";
import type { SmokeAnswer } from "#node/types/smoke-answer.type";

const SHA = "a".repeat(40);
const OLD = "b".repeat(40);
const BEFORE = "99999999-2222-3333-4444-555555555555";
const VERSION = "11111111-2222-3333-4444-555555555555";
const D1 = "00000000-0000-0000-0000-000000000000";
const REAL_D1 = "abcdefab-1234-5678-9abc-def012345678";

// A comment with a URL, https://x.test/a, and a trailing comma, as a hand-written wrangler.jsonc has.
const CONFIG = `{ "name": "stackra-registry", // note
  "d1_databases": [{ "database_id": "${D1}" },], /* gone */ }`;

const WEB: DeployTarget = {
  id: "production/web",
  environment: "production",
  kind: "web",
  destination: "cloudflare-workers",
  settings: {
    compatibilityDate: "2026-10-01",
    // These tests ship at once; the stepped rollout has its own tests.
    defaults: { rollout: [100] },
    members: {
      registry: {
        path: "workers/registry",
        ids: { REGISTRY_D1_DATABASE_ID: D1 },
        d1: ["stackra-registry"],
        optionalVars: ["REGISTRY_READ_ONLY"],
        secrets: ["REGISTRY_SIGNING_KEY"],
        smoke: [{ url: "https://npm.stackra.figentra.com/-/ping" }],
      },
      static: {
        path: "workers/static",
        smoke: [{ url: "https://static.test/schemas/index.json" }],
      },
      docs: { path: "apps/docs", kind: "docs" },
    },
  },
  scope: {},
};

/** The registry member with only a path and a smoke URL, for the rollout tests. */
const REGISTRY_SMOKED = { path: "workers/registry", smoke: [{ url: "https://x.test/ping" }] };

/**
 * One smoke answer from Worker version `version` (`undefined`: a version that names none), as a Worker with the
 * version proof answers: the header on every answer, and `{ version }` at `/-/version`.
 */
function answer(status: number, version: string | undefined, url = ""): SmokeAnswer {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) => (name.toLowerCase() === "x-stackra-version" ? (version ?? null) : null),
    },
    text: async () => (url.endsWith("/-/version") ? JSON.stringify({ version }) : "{}"),
  };
}

const ENV = {
  REGISTRY_D1_DATABASE_ID: REAL_D1,
  REGISTRY_READ_ONLY: "",
  REGISTRY_SIGNING_KEY: "signing-key-value",
};

/** `wrangler deployments list --json` with one deployment per message, newest last. */
function deployments(...messages: string[]): string {
  return JSON.stringify(
    messages.map((message, index) => ({
      created_on: new Date(Date.UTC(2026, 10, 1, 0, 0, index)).toISOString(),
      annotations: { "workers/message": message },
    })),
  );
}

/** A repository root holding the registry member's wrangler.jsonc. */
function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "runway-workers-"));
  mkdirSync(join(root, "workers/registry"), { recursive: true });
  mkdirSync(join(root, "workers/static"), { recursive: true });
  writeFileSync(join(root, "workers/registry/wrangler.jsonc"), CONFIG);
  writeFileSync(join(root, "workers/static/wrangler.jsonc"), `{ "name": "stackra-static" }`);
  return root;
}

/** Every secrets file a fake run was handed, to prove each is private and gone afterwards. */
const secretFiles: { path: string; mode: number }[] = [];

/** A runner that records each command (with its secrets file's content) and answers by the wrangler subcommand. */
function fakeRunner(
  root: string,
  answers: { head?: string; list?: string; deploy?: string } = {},
): { run: CommandRunner; calls: string[]; configs: string[] } {
  const calls: string[] = [];
  const configs: string[] = [];
  const run: CommandRunner = async (command, args, options) => {
    const where = (options.cwd ?? ".").replace(root, "<root>");
    const at = args.indexOf("--secrets-file");
    const file = at === -1 ? undefined : args[at + 1];
    const shown =
      file === undefined
        ? args
        : args.map((arg, index) => (index === at + 1 ? "<secrets-file>" : arg));
    if (file !== undefined) secretFiles.push({ path: file, mode: statSync(file).mode & 0o777 });
    calls.push(
      `${where}$ ${[command, ...shown].join(" ")}${file === undefined ? "" : ` <<< ${readFileSync(file, "utf8")}`}`,
    );
    if (command === "git") return `${answers.head ?? SHA}\n`;
    const sub = args[2] === "versions" ? `versions ${args[3]}` : args[2];
    if (sub === "versions upload") {
      configs.push(readFileSync(join(options.cwd ?? "", "wrangler.jsonc"), "utf8"));
      if (answers.deploy === "throw") throw new Error("deploy failed");
      return `Uploaded\nWorker Version ID: ${VERSION}\n`;
    }
    if (sub === "deploy") return `Deployed\nCurrent Version ID: ${VERSION}\n`;
    if (sub === "deployments" && args[3] === "status")
      return JSON.stringify({ versions: [{ version_id: BEFORE, percentage: 100 }] });
    if (sub === "deployments") return answers.list ?? deployments(SHA);
    return "";
  };
  return { run, calls, configs };
}

/** The provider over `root`, with a fake runner, environment and fetch. */
function workers(
  root: string,
  run: CommandRunner,
  options: { env?: Record<string, string>; status?: number } = {},
): CloudflareWorkersProviderDriver {
  return Object.assign(new CloudflareWorkersProviderDriver(), {
    root,
    run,
    env: options.env ?? ENV,
    fetch: async (url: string) => answer(options.status ?? 200, VERSION, url),
    // Every Custom Domain resolves as an attached one does; the STA-3722 block answers otherwise.
    resolveHost: async () => ({ found: true }),
    smokeAttempts: 3,
    smokeIntervalMs: 0,
    // The deploy log has its own tests (STA-2860); the others keep the test output quiet.
    log: () => undefined,
  });
}

describe("CloudflareWorkersProviderDriver", () => {
  it("plans each member of the target's kind: build, migrations, upload, deploy", () => {
    const driver = workers(".", fakeRunner(".").run);
    expect(
      driver
        .plan(WEB, SHA)
        .map((step) => `${step.cwd ?? "."}$ ${[step.command, ...step.args].join(" ")}`),
    ).toEqual([
      ".$ pnpm turbo run build --filter=./workers/registry",
      "workers/registry$ pnpm exec wrangler d1 migrations apply stackra-registry --remote",
      `workers/registry$ pnpm exec wrangler versions upload --message ${SHA} --var REGISTRY_READ_ONLY:$REGISTRY_READ_ONLY --secrets-file <secrets-file>`,
      `workers/registry$ pnpm exec wrangler versions deploy $SERVING@100 $VERSION@0 --message ${SHA} (0% smoke) --yes`,
      `workers/registry$ pnpm exec wrangler versions deploy $VERSION@100 --message ${SHA} --yes`,
      ".$ pnpm turbo run build --filter=./workers/static",
      `workers/static$ pnpm exec wrangler versions upload --message ${SHA}`,
      `workers/static$ pnpm exec wrangler versions deploy $SERVING@100 $VERSION@0 --message ${SHA} (0% smoke) --yes`,
      `workers/static$ pnpm exec wrangler versions deploy $VERSION@100 --message ${SHA} --yes`,
    ]);
  });

  it("plans a member with Durable Object migrations through wrangler deploy", () => {
    const root = repository();
    writeFileSync(
      join(root, "workers/registry/wrangler.jsonc"),
      `{ "name": "x", // a Durable Object
  "migrations": [{ "tag": "v1" },], }`,
    );
    const steps = workers(root, fakeRunner(root).run)
      .plan(WEB, SHA)
      .filter((step) => step.cwd?.endsWith("workers/registry"))
      .map((step) => step.args.join(" "));
    expect(steps.at(-1)).toBe(
      `exec wrangler deploy --message ${SHA} --var REGISTRY_READ_ONLY:$REGISTRY_READ_ONLY --secrets-file <secrets-file>`,
    );
    expect(steps.some((step) => step.includes("versions"))).toBe(false);
  });

  it("applies with the real ids, sends secrets in a private file, restores the config and records versions", async () => {
    const root = repository();
    const { run, calls, configs } = fakeRunner(root);
    const record = await workers(root, run).apply(WEB, SHA);

    expect(record).toEqual({
      target: "production/web",
      sha: SHA,
      reference: `registry=${VERSION},static=${VERSION}`,
    });
    expect(configs[0]).toContain(REAL_D1);
    // The operational settings come from runway.yaml: the root's compatibility date and the base.
    expect(JSON.parse(configs[0] ?? "")).toMatchObject({
      name: "stackra-registry",
      compatibility_date: "2026-10-01",
      workers_dev: false,
      upload_source_maps: true,
      observability: { logs: { enabled: true, invocation_logs: true }, issues: { enabled: true } },
    });
    expect(readFileSync(join(root, "workers/registry/wrangler.jsonc"), "utf8")).toBe(CONFIG);
    expect(calls).toContain(
      `<root>/workers/registry$ pnpm exec wrangler versions upload --message ${SHA} --var REGISTRY_READ_ONLY: --secrets-file <secrets-file> <<< {"REGISTRY_SIGNING_KEY":"signing-key-value"}`,
    );
    // Staged at 0% beside the version serving (its message is no bare SHA), then moved.
    expect(
      calls.filter(
        (call) => call.startsWith("<root>/workers/registry$") && call.includes("versions deploy"),
      ),
    ).toEqual([
      `<root>/workers/registry$ pnpm exec wrangler versions deploy ${BEFORE}@100 ${VERSION}@0 --message ${SHA} (0% smoke) --yes`,
      `<root>/workers/registry$ pnpm exec wrangler versions deploy ${VERSION}@100 --message ${SHA} --yes`,
    ]);
    expect(calls.filter((call) => call.includes("signing-key-value"))).toHaveLength(1);
    // The secrets file was readable only by its owner and is removed once the upload returns.
    expect(secretFiles.length).toBeGreaterThan(0);
    for (const { path, mode } of secretFiles) {
      expect(mode).toBe(0o600);
      expect(existsSync(path)).toBe(false);
    }
  });

  it("smoke-tests the version at 0% by override and moves no traffic when it fails", async () => {
    const root = repository();
    const { run, calls } = fakeRunner(root);
    const urls: string[] = [];
    const driver = workers(root, run);
    driver.fetch = async (url, headers) => {
      urls.push(`${url} ${headers?.["Cloudflare-Workers-Version-Overrides"]}`);
      return answer(503, VERSION);
    };
    await expect(driver.apply(WEB, SHA)).rejects.toThrow(/0% smoke/);
    // The check is retried, three attempts in the test.
    expect(urls).toEqual(
      Array.from(
        { length: 3 },
        () => `https://npm.stackra.figentra.com/-/ping stackra-registry="${VERSION}"`,
      ),
    );
    // In the deployment at 0% for the smoke, then out again: it never takes traffic.
    expect(
      calls
        .filter((call) => call.includes("versions deploy"))
        .map((call) => call.split("deploy ")[1]?.split(" --")[0]),
    ).toEqual([`${BEFORE}@100 ${VERSION}@0`, `${BEFORE}@100`]);
    expect(calls.at(-1)).toContain(`--message ${SHA} (0% smoke failed)`);
  });

  it("rolls a production api Worker out in steps, and all at once with a migration or off production", async () => {
    const root = repository();
    const gradual = {
      ...WEB,
      settings: { members: { registry: { ...REGISTRY_SMOKED, preset: "api" } } },
    };
    const holds: number[] = [];
    const first = fakeRunner(root);
    const driver = workers(root, first.run);
    driver.sleep = async (ms) => void holds.push(ms);
    await driver.apply(gradual, SHA);
    const deploys = first.calls.filter((call) => call.includes("versions deploy"));
    expect(deploys.map((call) => call.split("deploy ")[1]?.split(" --")[0])).toEqual([
      `${BEFORE}@100 ${VERSION}@0`,
      `${VERSION}@10 ${BEFORE}@90`,
      `${VERSION}@50 ${BEFORE}@50`,
      `${VERSION}@100`,
    ]);
    expect(holds).toHaveLength(2);

    // Off production: staged at 0%, then all at once.
    const staging = fakeRunner(root);
    await workers(root, staging.run).apply({ ...gradual, environment: "staging" }, SHA);
    expect(staging.calls.filter((call) => call.includes("versions deploy"))).toHaveLength(2);

    writeFileSync(
      join(root, "workers/registry/wrangler.jsonc"),
      `{ "name": "x", // a Durable Object
  "migrations": [{ "tag": "v1" },], }`,
    );
    const migrating = fakeRunner(root);
    await workers(root, migrating.run).apply(gradual, SHA);
    expect(migrating.calls.some((call) => call.includes("versions"))).toBe(false);
    expect(migrating.calls.some((call) => call.includes("wrangler deploy"))).toBe(true);
  });

  it("steps a member with no preset by default, and moves a never-deployed Worker at once", async () => {
    const root = repository();
    const plain = { ...WEB, settings: { members: { registry: REGISTRY_SMOKED } } };
    const stepped = fakeRunner(root);
    const driver = workers(root, stepped.run);
    driver.sleep = async () => {};
    await driver.apply(plain, SHA);
    // The 0% stage, then 10, 50 and 100.
    expect(stepped.calls.filter((call) => call.includes("versions deploy"))).toHaveLength(4);

    const first = fakeRunner(root);
    const fresh = workers(root, async (command, args, options) => {
      if (args.includes("deployments") && args.includes("status"))
        throw new Error("This Worker does not exist on your account. [code: 10007]");
      return first.run(command, args, options);
    });
    fresh.sleep = async () => {
      throw new Error("a first deploy holds no step");
    };
    await fresh.apply(plain, SHA);
    // A Worker that does not exist cannot take a version upload: `wrangler deploy` creates it at 100% (STA-3722).
    expect(first.calls.some((call) => call.includes("versions"))).toBe(false);
    expect(first.calls).toContain(
      `<root>/workers/registry$ pnpm exec wrangler deploy --message ${SHA}`,
    );

    // Any other status failure stops the deploy before traffic moves, a "not found" without code 10007 included (a
    // wrong account or a renamed Worker must not take the first-deploy path straight to 100%).
    for (const message of ["rate limited", "Worker not found", "Account does not exist"]) {
      const calls: string[] = [];
      const broken = workers(root, async (command, args, options) => {
        if (args.includes("deployments") && args.includes("status")) throw new Error(message);
        calls.push(args.join(" "));
        return fakeRunner(root).run(command, args, options);
      });
      await expect(broken.apply(plain, SHA)).rejects.toThrow(message);
      expect(calls.some((call) => call.includes("versions deploy"))).toBe(false);
    }
  });

  it("puts the previous version back when a rollout step fails its smoke", async () => {
    const root = repository();
    const gradual = {
      ...WEB,
      settings: { members: { registry: { ...REGISTRY_SMOKED, preset: "api" } } },
    };
    const { run, calls } = fakeRunner(root);
    let seen = 0;
    const driver = workers(root, run);
    driver.sleep = async () => {};
    driver.fetch = async () => answer(++seen < 3 ? 200 : 503, VERSION); // 0%, step 1 pass; step 2 fails
    const failure = driver.apply(gradual, SHA);
    await expect(failure).rejects.toThrow(RunwayDeployFailedError);
    await expect(failure).rejects.toMatchObject({
      results: [{ record: { reference: `registry=${BEFORE}` } }],
    });
    expect(calls.at(-1)).toContain(
      `wrangler rollback ${BEFORE} --message ${SHA} (rolled back to ${BEFORE})`,
    );
    // The 0% stage, 10% and the failed 50%; only a 100% step would carry the bare SHA.
    expect(
      calls
        .filter((call) => call.includes("versions deploy"))
        .map((call) => call.split("--message ")[1]),
    ).toEqual([`${SHA} (0% smoke) --yes`, `${SHA} (10%) --yes`, `${SHA} (50%) --yes`]);

    // A failing first move changes nothing, so nothing is reverted.
    const first = fakeRunner(root);
    const stuck = workers(root, async (command, args, options) => {
      if (args.includes("deploy") && args.includes("versions")) throw new Error("move failed");
      return first.run(command, args, options);
    });
    await expect(stuck.apply(gradual, SHA)).rejects.toThrow("move failed");
    expect(first.calls.some((call) => call.includes("rollback"))).toBe(false);
  });

  it("restores the config when the deploy fails", async () => {
    const root = repository();
    const { run } = fakeRunner(root, { deploy: "throw" });
    await expect(workers(root, run).apply(WEB, SHA)).rejects.toThrow("deploy failed");
    expect(readFileSync(join(root, "workers/registry/wrangler.jsonc"), "utf8")).toBe(CONFIG);
  });

  it("refuses a member with no smoke check before anything ships: nothing would prove its version", async () => {
    const root = repository();
    const { run, calls } = fakeRunner(root);
    const bare = { ...WEB, settings: { members: { static: { path: "workers/static" } } } };
    await expect(workers(root, run).apply(bare, SHA)).rejects.toMatchObject({
      issues: [{ path: "targets.cloudflare-workers.members.static.smoke" }],
    });
    expect(calls).toEqual([`.$ git rev-parse HEAD`]);
  });

  it("refuses another checkout, and an unset secret or bad id before anything ships", async () => {
    const root = repository();
    const other = fakeRunner(root, { head: OLD });
    await expect(workers(root, other.run).apply(WEB, SHA)).rejects.toThrow(RunwayUnresolvedError);

    const unset = fakeRunner(root);
    const driver = workers(root, unset.run, {
      env: { REGISTRY_D1_DATABASE_ID: '"},{"x', REGISTRY_SIGNING_KEY: "" },
    });
    const failure = driver.apply(WEB, SHA);
    await expect(failure).rejects.toThrow(RunwayInvalidError);
    await expect(failure).rejects.toMatchObject({
      issues: [
        { path: "targets.cloudflare-workers.members.registry.ids.REGISTRY_D1_DATABASE_ID" },
        { path: "targets.cloudflare-workers.members.registry.secrets" },
      ],
    });
    expect(unset.calls).toEqual([`.$ git rev-parse HEAD`]);
  });

  it("reads the current commit from every member and verifies with the smoke URL", async () => {
    const root = repository();
    const record = { target: WEB.id, sha: SHA, reference: `registry=${VERSION},static=${VERSION}` };

    // A 0% stage's message is no bare SHA: the commit that serves is still the one read.
    const same = fakeRunner(root, {
      list: deployments(OLD, SHA, "Secret Change", `${"c".repeat(40)} (0% smoke)`),
    });
    expect(await workers(root, same.run).current(WEB)).toBe(SHA);
    expect(await workers(root, same.run).verify(WEB, record)).toEqual({ status: "up" });
    expect((await workers(root, same.run, { status: 503 }).verify(WEB, record)).status).toBe(
      "down",
    );
    // The smoke URL answers 200, but from another version than the record's: down.
    const other = workers(root, same.run);
    other.fetch = async () => answer(200, BEFORE);
    expect(await other.verify(WEB, record)).toEqual({
      status: "down",
      detail: `registry smoke https://npm.stackra.figentra.com/-/ping was answered by version ${BEFORE}, not ${VERSION} after 3 attempts`,
    });
    // A record without the member's version has nothing to prove against.
    expect(
      await workers(root, same.run).verify(WEB, { ...record, reference: `registry=${VERSION}` }),
    ).toEqual({
      status: "down",
      detail: "static has no recorded version to prove its smoke against",
    });

    const never = fakeRunner(root, { list: "[]" });
    expect(await workers(root, never.run).current(WEB)).toBeNull();
    expect((await workers(root, never.run).verify(WEB, record)).status).toBe("down");
  });

  it("maps a secret to another variable and retries a bearer smoke check until it answers", async () => {
    const root = repository();
    mkdirSync(join(root, "workers/turbo-cache"), { recursive: true });
    writeFileSync(
      join(root, "workers/turbo-cache/wrangler.jsonc"),
      `{ "name": "stackra-turbo-cache" }`,
    );
    const cache = "https://turbo.stackra.figentra.com/v8/artifacts/status";
    const target: DeployTarget = {
      ...WEB,
      settings: {
        defaults: { rollout: [100] },
        members: {
          "turbo-cache": {
            path: "workers/turbo-cache",
            secrets: { TURBO_CACHE_TOKEN: "TURBO_TOKEN" },
            smoke: [{ url: cache, bearer: "TURBO_TOKEN" }],
          },
        },
      },
    };
    const { run, calls } = fakeRunner(root);
    // The 0% smoke retries once, the 100% step and the verify read one 2xx each; later answers are 503.
    const statuses = [503, 200, 200, 200];
    const seen: string[] = [];
    const driver = Object.assign(workers(root, run, { env: { TURBO_TOKEN: "cache-token" } }), {
      fetch: async (url: string, headers: Readonly<Record<string, string>>) => {
        seen.push(`${url} ${headers["authorization"] ?? ""}`);
        return answer(statuses.shift() ?? 503, VERSION);
      },
    });

    const record = await driver.apply(target, SHA);
    expect(calls).toContain(
      `<root>/workers/turbo-cache$ pnpm exec wrangler versions upload --message ${SHA} --secrets-file <secrets-file> <<< {"TURBO_CACHE_TOKEN":"cache-token"}`,
    );
    expect(await driver.verify(target, record)).toEqual({ status: "up" });
    expect(seen).toEqual(Array.from({ length: 4 }, () => `${cache} Bearer cache-token`));
    expect((await driver.verify(target, record)).detail).toBe(
      `turbo-cache smoke ${cache} answered 503 after 3 attempts`,
    );
    await expect(workers(root, run, { env: {} }).apply(target, SHA)).rejects.toMatchObject({
      issues: [
        { path: "targets.cloudflare-workers.members.turbo-cache.secrets" },
        { path: "targets.cloudflare-workers.members.turbo-cache.smoke" },
      ],
    });
  });

  it("rolls each member back to its recorded version, and refuses a record without one", async () => {
    const root = repository();
    const { run, calls } = fakeRunner(root);
    const to = { target: WEB.id, sha: OLD, reference: `registry=${VERSION},static=${VERSION}` };
    expect(await workers(root, run).rollback(WEB, to)).toEqual(to);
    expect(calls).toEqual([
      `<root>/workers/registry$ pnpm exec wrangler rollback ${VERSION} --message ${OLD}`,
      `<root>/workers/static$ pnpm exec wrangler rollback ${VERSION} --message ${OLD}`,
    ]);
    await expect(
      workers(root, run).rollback(WEB, { ...to, reference: `registry=${VERSION}` }),
    ).rejects.toThrow(RunwayUnresolvedError);
  });

  it("ships only the named members, and names the runway.yaml path of a bad setting", () => {
    const driver = Object.assign(workers(".", fakeRunner(".").run), { only: ["static"] });
    expect(driver.plan(WEB, SHA)).toHaveLength(4);
    expect(() =>
      driver.plan({ ...WEB, settings: { members: { static: { path: "../outside" } } } }, SHA),
    ).toThrow(/targets\.cloudflare-workers\.members\.static\.path/);
    expect(() => driver.plan({ ...WEB, kind: "mobile" }, SHA)).toThrow(RunwayUnresolvedError);
  });

  describe("with runways (declared secrets read from the decrypted sops scope)", () => {
    const RUNWAYS: DeployRunways = {
      root: {
        project: "acme",
        environments: { production: {} },
        providers: { github: { org: "acme", repo: "platform" } },
      },
      members: [
        { member: "registry", folder: "workers", runway: { secrets: ["REGISTRY_SIGNING_KEY"] } },
      ],
    };

    it("sends the job environment's value in the secrets file", async () => {
      const root = repository();
      const { run, calls } = fakeRunner(root);
      const driver = workers(root, run, {
        env: {
          REGISTRY_D1_DATABASE_ID: REAL_D1,
          REGISTRY_READ_ONLY: "",
          REGISTRY_SIGNING_KEY: "sops-value",
        },
      });
      driver.runways = RUNWAYS;
      driver.ci = true;
      await driver.apply(WEB, SHA);
      expect(calls).toContain(
        `<root>/workers/registry$ pnpm exec wrangler versions upload --message ${SHA} --var REGISTRY_READ_ONLY: --secrets-file <secrets-file> <<< {"REGISTRY_SIGNING_KEY":"sops-value"}`,
      );
    });

    it("ships nothing when the job's environment lacks a secret", async () => {
      const root = repository();
      const { run, calls } = fakeRunner(root);
      const driver = workers(root, run, {
        env: { REGISTRY_D1_DATABASE_ID: REAL_D1, REGISTRY_READ_ONLY: "" },
      });
      driver.runways = RUNWAYS;
      driver.ci = true;
      await expect(driver.apply(WEB, SHA)).rejects.toThrow("REGISTRY_SIGNING_KEY");
      expect(calls.some((call) => /wrangler (deploy|versions)/.test(call))).toBe(false);
    });
  });
});

const target = (settings: Record<string, unknown>): DeployTarget => ({
  ...WEB,
  settings: {
    ...WEB.settings,
    members: { static: { path: "workers/static", ...settings } },
  },
});

describe("CloudflareWorkersProviderDriver drift", () => {
  const ACCOUNT = "d861f9ac9df28b7f0b1298cc0c89bc9d";
  // The worker base turns logs on (ADR 0519), so a matching Worker reports them on.
  const OBSERVED = { enabled: true, logs: { enabled: true, invocation_logs: true } };
  const drifting = (root: string, live: Record<string, Record<string, unknown>>) => {
    const reads: string[] = [];
    const provider = workers(root, fakeRunner(root).run, {
      env: { CLOUDFLARE_API_TOKEN_READ: "read", CLOUDFLARE_ACCOUNT_ID: ACCOUNT },
    });
    provider.read = async (path, token) => {
      reads.push(`${path} ${token}`);
      return live[path.endsWith("/subdomain") ? "subdomain" : "settings"] ?? {};
    };
    return { provider, reads };
  };
  it("is empty when Cloudflare reports what runway.yaml renders", async () => {
    const { provider, reads } = drifting(repository(), {
      settings: { compatibility_date: "2026-10-01", observability: OBSERVED },
      subdomain: { enabled: false, previews_enabled: false },
    });
    const [result] = await provider.drift(
      target({ compatibilityDate: "2026-10-01", workersDev: false }),
    );
    expect(result?.rows).toEqual([]);
    expect(reads.every((read) => read.endsWith(" read"))).toBe(true);
  });

  it("lists each differing setting, and an unset one", async () => {
    const { provider } = drifting(repository(), {
      settings: { compatibility_date: "2026-01-01", observability: OBSERVED },
      subdomain: { enabled: true },
    });
    const [result] = await provider.drift(
      target({ compatibilityDate: "2026-10-01", workersDev: false }),
    );
    expect(result?.worker).toBe("stackra-static");
    expect(result?.rows).toEqual([
      { key: "compatibility_date", rendered: '"2026-10-01"', live: '"2026-01-01"' },
      { key: "workers_dev", rendered: "false", live: "true" },
    ]);
  });

  it("refuses without the read token, and never calls anything but a read", async () => {
    const root = repository();
    const provider = workers(root, fakeRunner(root).run, { env: {} });
    await expect(provider.drift(target({}))).rejects.toBeInstanceOf(RunwayUnresolvedError);
  });
});

/**
 * A fake Cloudflare account holding one Worker: wrangler's uploads, deployments and rollbacks change its current
 * deployment, and the edge routes each smoke request as Cloudflare does. An override (`Cloudflare-Workers-Version-
 * Overrides: <worker>="<id>"`) is honoured only for a version in the current deployment; any other request goes to the
 * version with the most traffic. `ignoresOverrides` drops every override (a Cloudflare that never honours one). The
 * versions in `broken` answer 503; every answer names the version that gave it, as the Workers now do, except the
 * versions in `unnamed` (uploaded before the proof existed): they send no header and have no `/-/version` route. The
 * account starts with BEFORE serving 100%, deployed with the message OLD; each deployment's message is kept for
 * `wrangler deployments list`.
 */
function cloudflare(
  root: string,
  options: {
    readonly ignoresOverrides?: boolean;
    readonly broken?: readonly string[];
    readonly unnamed?: readonly string[];
  } = {},
) {
  let deployment = new Map<string, number>([[BEFORE, 100]]);
  /** Each deployment change and each smoke answer, in order: `deploy <specs>` or `smoke <url> <served version>`. */
  const timeline: string[] = [];
  /** Every deployment's message, oldest first. */
  const messages: string[] = [OLD];
  const run: CommandRunner = async (command, args) => {
    if (command === "git") return `${SHA}\n`;
    const at = args.indexOf("--message");
    if (args[2] === "versions" && args[3] === "upload") return `Worker Version ID: ${VERSION}\n`;
    if (args[2] === "versions" && args[3] === "deploy") {
      const specs = args.slice(4, at);
      deployment = new Map(
        specs.map((spec) => [spec.split("@")[0] ?? "", Number(spec.split("@")[1])] as const),
      );
      messages.push(args[at + 1] ?? "");
      timeline.push(`deploy ${specs.join(" ")}`);
      return "";
    }
    if (args[2] === "rollback") {
      deployment = new Map([[args[3] ?? "", 100]]);
      messages.push(args[at + 1] ?? "");
      timeline.push(`rollback ${args[3]}`);
      return "";
    }
    if (args[2] === "deployments" && args[3] === "status")
      return JSON.stringify({
        versions: [...deployment].map(([version_id, percentage]) => ({ version_id, percentage })),
      });
    if (args[2] === "deployments") return deployments(...messages);
    return "";
  };
  const fetch = async (url: string, headers: Readonly<Record<string, string>> = {}) => {
    const override = Object.entries(headers).find(
      ([name]) => name.toLowerCase() === "cloudflare-workers-version-overrides",
    )?.[1];
    const asked = /^[a-z0-9-]+="([^"]+)"$/.exec(override ?? "")?.[1];
    const routed = [...deployment].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    const served =
      asked !== undefined && !options.ignoresOverrides && deployment.has(asked) ? asked : routed;
    timeline.push(`smoke ${new URL(url).pathname} ${served === VERSION ? "new" : "old"}`);
    if (options.unnamed?.includes(served))
      return answer(url.endsWith("/-/version") ? 404 : 200, undefined);
    return answer(options.broken?.includes(served) ? 503 : 200, served, url);
  };
  const driver = workers(root, run);
  driver.fetch = fetch;
  driver.sleep = async () => {};
  return { driver, timeline, messages, deployment: () => Object.fromEntries(deployment) };
}

describe("CloudflareWorkersProviderDriver version proof (STA-2786)", () => {
  /** The registry as runway.yaml ships it: an `api` member, 10/50/100 in production, two smoke URLs. */
  const REGISTRY: DeployTarget = {
    ...WEB,
    settings: {
      members: {
        registry: {
          path: "workers/registry",
          preset: "api",
          ids: { REGISTRY_D1_DATABASE_ID: D1 },
          d1: ["stackra-registry"],
          optionalVars: ["REGISTRY_READ_ONLY"],
          secrets: ["REGISTRY_SIGNING_KEY"],
          smoke: [
            { url: "https://npm.stackra.figentra.com/-/ping" },
            { url: "https://npm.stackra.figentra.com/-/npm/v1/keys" },
          ],
        },
      },
    },
  };

  it("reproduces the old false pass: an override sent before the version is in the deployment reaches the old version with 200", async () => {
    // The order the driver used before: upload, then smoke by override, with the new version in no deployment.
    const { driver, timeline } = cloudflare(repository(), { broken: [VERSION] });
    const reply = await driver.fetch("https://npm.stackra.figentra.com/-/ping", {
      "Cloudflare-Workers-Version-Overrides": `stackra-registry="${VERSION}"`,
    });
    // A status-only smoke passes on the old version, though the new one is broken.
    expect(reply.ok).toBe(true);
    expect(reply.headers.get("x-stackra-version")).toBe(BEFORE);
    expect(timeline).toEqual(["smoke /-/ping old"]);
  });

  it("stages the new version at 0% first, then proves every step's smoke came from it through 10/50/100", async () => {
    const { driver, timeline, deployment } = cloudflare(repository());
    expect(await driver.apply(REGISTRY, SHA)).toMatchObject({ reference: `registry=${VERSION}` });
    const smokes = ["smoke /-/ping new", "smoke /-/npm/v1/keys new"];
    expect(timeline).toEqual([
      `deploy ${BEFORE}@100 ${VERSION}@0`,
      ...smokes,
      `deploy ${VERSION}@10 ${BEFORE}@90`,
      ...smokes,
      `deploy ${VERSION}@50 ${BEFORE}@50`,
      ...smokes,
      `deploy ${VERSION}@100`,
      ...smokes,
    ]);
    expect(deployment()).toEqual({ [VERSION]: 100 });
  });

  it("fails the 0% smoke when Cloudflare serves the old version with 200s, and moves no traffic", async () => {
    // The false pass the old driver let through: every answer is a 200, all from the old version.
    const { driver, timeline, deployment } = cloudflare(repository(), { ignoresOverrides: true });
    await expect(driver.apply(REGISTRY, SHA)).rejects.toThrow(
      `registry version ${VERSION} failed its 0% smoke https://npm.stackra.figentra.com/-/ping was answered by version ${BEFORE}, not ${VERSION} after 3 attempts; no traffic moved`,
    );
    expect(timeline).toEqual([
      `deploy ${BEFORE}@100 ${VERSION}@0`,
      "smoke /-/ping old",
      "smoke /-/ping old",
      "smoke /-/ping old",
      `deploy ${BEFORE}@100`,
    ]);
    // The old version serves everything and the new one has left the deployment.
    expect(deployment()).toEqual({ [BEFORE]: 100 });
  });

  it("catches a broken new version at 0% that the old order would have promoted", async () => {
    const { driver, timeline, deployment } = cloudflare(repository(), { broken: [VERSION] });
    await expect(driver.apply(REGISTRY, SHA)).rejects.toThrow(
      /failed its 0% smoke .*\/-\/ping answered 503 after 3 attempts; no traffic moved/,
    );
    expect(timeline.filter((line) => line.startsWith("deploy"))).toEqual([
      `deploy ${BEFORE}@100 ${VERSION}@0`,
      `deploy ${BEFORE}@100`,
    ]);
    expect(deployment()).toEqual({ [BEFORE]: 100 });
  });

  it("rolls back when a later step's smoke reaches the old version", async () => {
    // Overrides work while the new version holds 0%; from 10% on the edge ignores them and the old version answers.
    const sim = cloudflare(repository());
    const honoured = sim.driver.fetch;
    sim.driver.fetch = async (url, headers) =>
      sim.timeline.some((line) => line.startsWith(`deploy ${VERSION}@10`))
        ? answer(200, BEFORE, url)
        : honoured(url, headers);
    const failure = sim.driver.apply(REGISTRY, SHA);
    await expect(failure).rejects.toThrow(RunwayDeployFailedError);
    await expect(failure).rejects.toMatchObject({
      results: [{ record: { reference: `registry=${BEFORE}` } }],
    });
    expect(sim.timeline.filter((line) => !line.startsWith("smoke"))).toEqual([
      `deploy ${BEFORE}@100 ${VERSION}@0`,
      `deploy ${VERSION}@10 ${BEFORE}@90`,
      `rollback ${BEFORE}`,
    ]);
  });

  it("proves a static member through /-/version before and after its checks", async () => {
    const root = repository();
    const STATIC: DeployTarget = {
      ...WEB,
      settings: {
        defaults: { rollout: [100] },
        members: {
          static: {
            path: "workers/static",
            smoke: [{ url: "https://static.test/schemas/index.json" }],
            versionProof: "route",
          },
        },
      },
    };
    // An asset answers with no version header; only the route names the version.
    const asked: string[] = [];
    const proving = (served: string) =>
      Object.assign(workers(root, fakeRunner(root).run), {
        fetch: async (url: string) => {
          asked.push(new URL(url).pathname);
          return url.endsWith("/-/version")
            ? answer(200, served, url)
            : answer(200, undefined, url);
        },
      });
    await proving(VERSION).apply(STATIC, SHA);
    // At 0% and at 100%: the route, the asset, the route.
    expect(asked).toEqual(
      Array.from({ length: 2 }, () => ["/-/version", "/schemas/index.json", "/-/version"]).flat(),
    );
    await expect(proving(BEFORE).apply(STATIC, SHA)).rejects.toThrow(
      `static version ${VERSION} failed its 0% smoke https://static.test/-/version was answered by version ${BEFORE}, not ${VERSION} after 3 attempts`,
    );
  });

  it("fails a Worker that names no version, and a first deploy whose smoke fails with nothing to go back to", async () => {
    const root = repository();
    const silent = Object.assign(workers(root, fakeRunner(root).run), {
      fetch: async () => answer(200, undefined),
    });
    await expect(silent.apply(WEB, SHA)).rejects.toThrow(
      /named no version \(no x-stackra-version header\)/,
    );

    const first = fakeRunner(root);
    const fresh = Object.assign(
      workers(root, async (command, args, options) => {
        if (args.includes("deployments") && args.includes("status"))
          throw new Error("This Worker does not exist on your account. [code: 10007]");
        return first.run(command, args, options);
      }),
      { fetch: async () => answer(200, BEFORE) },
    );
    await expect(fresh.apply(WEB, SHA)).rejects.toThrow(
      /failed its smoke after its first deploy .* there is no earlier version to go back to/,
    );
    expect(first.calls.some((call) => call.includes("rollback"))).toBe(false);
  });

  it("gives up on another version after proofAttempts, and says when taking the version out fails too", async () => {
    const root = repository();
    const seen: string[] = [];
    const { run } = fakeRunner(root);
    const driver = Object.assign(
      workers(root, async (command, args, options) => {
        // Only the move that takes the failed version out again (`<before>@100` alone) fails.
        if (args.includes("deploy") && args.at(4) === `${BEFORE}@100` && args.length === 8)
          throw new Error("rate limited");
        return run(command, args, options);
      }),
      {
        smokeAttempts: 60,
        proofAttempts: 2,
        fetch: async (url: string) => {
          seen.push(url);
          return answer(200, BEFORE, url);
        },
      },
    );
    await expect(driver.apply(WEB, SHA)).rejects.toThrow(
      /after 2 attempts; no traffic moved; taking it out of the deployment failed too \(rate limited\)/,
    );
    expect(seen).toHaveLength(2);
  });

  it("keeps current() on the commit that serves after a failed 50% step and after a failed 100% step", async () => {
    // From 50% on the edge ignores overrides and the old version answers: the 50% smoke fails.
    const half = cloudflare(repository());
    const honoured = half.driver.fetch;
    half.driver.fetch = async (url, headers) =>
      half.timeline.some((line) => line.startsWith(`deploy ${VERSION}@50`))
        ? answer(200, BEFORE, url)
        : honoured(url, headers);
    await expect(half.driver.apply(REGISTRY, SHA)).rejects.toThrow(RunwayDeployFailedError);
    expect(half.deployment()).toEqual({ [BEFORE]: 100 });
    expect(half.messages).toEqual([
      OLD,
      `${SHA} (0% smoke)`,
      `${SHA} (10%)`,
      `${SHA} (50%)`,
      `${SHA} (rolled back to ${BEFORE})`,
    ]);
    // BEFORE serves everything again: current() names its commit, not the failed one.
    expect(await half.driver.current(REGISTRY)).toBe(OLD);

    // The 100% step is a bare SHA; its rollback ends the attempt, so current() skips back past it.
    const full = cloudflare(repository());
    const fine = full.driver.fetch;
    full.driver.fetch = async (url, headers) =>
      full.timeline.includes(`deploy ${VERSION}@100`)
        ? answer(503, VERSION, url)
        : fine(url, headers);
    await expect(full.driver.apply(REGISTRY, SHA)).rejects.toThrow(RunwayDeployFailedError);
    expect(full.messages.slice(-2)).toEqual([SHA, `${SHA} (rolled back to ${BEFORE})`]);
    expect(await full.driver.current(REGISTRY)).toBe(OLD);

    // A later good deploy of the same commit is read again.
    full.messages.push(`${SHA} (0% smoke)`, SHA);
    expect(await full.driver.current(REGISTRY)).toBe(SHA);
  });

  it("verifies a rollback to a version older than the proof from Cloudflare's own deployment", async () => {
    // BEFORE was uploaded before STA-2786: it names no version and has no /-/version route.
    const sim = cloudflare(repository(), { unnamed: [BEFORE] });
    const to = { target: REGISTRY.id, sha: OLD, reference: `registry=${BEFORE}` };
    expect(await sim.driver.rollback(REGISTRY, to)).toEqual(to);
    expect(await sim.driver.verify(REGISTRY, to)).toEqual({
      status: "up",
      detail: `registry smoke https://npm.stackra.figentra.com/-/ping, https://npm.stackra.figentra.com/-/npm/v1/keys named no version (a version older than the proof); Cloudflare serves ${BEFORE} at 100%`,
    });

    // Cloudflare's deployment does not hold the recorded version at 100%: down, naming the split.
    await sim.driver.run(
      "pnpm",
      ["exec", "wrangler", "versions", "deploy", `${BEFORE}@90`, `${VERSION}@10`, "--message", OLD],
      {},
    );
    const split = await sim.driver.verify(REGISTRY, to);
    expect(split.status).toBe("down");
    expect(split.detail).toContain(`not ${BEFORE}@100`);

    // A version that names another version is still down: only a missing name falls back.
    const other = cloudflare(repository());
    other.driver.fetch = async (url) => answer(200, VERSION, url);
    expect((await other.driver.verify(REGISTRY, to)).status).toBe("down");
    // An unnamed answer that is not 2xx is down too.
    const broken = cloudflare(repository());
    broken.driver.fetch = async () => answer(503, undefined);
    expect((await broken.driver.verify(REGISTRY, to)).detail).toMatch(/answered 503/);
  });

  it("verifies a static member's pre-proof version whose /-/version answers 404", async () => {
    const root = repository();
    const STATIC: DeployTarget = {
      ...WEB,
      settings: {
        members: {
          static: {
            path: "workers/static",
            smoke: [{ url: "https://static.test/schemas/index.json" }],
            versionProof: "route",
          },
        },
      },
    };
    const sim = cloudflare(root, { unnamed: [BEFORE] });
    const to = { target: STATIC.id, sha: OLD, reference: `static=${BEFORE}` };
    await sim.driver.rollback(STATIC, to);
    const report = await sim.driver.verify(STATIC, to);
    expect(report.status).toBe("up");
    expect(report.detail).toContain("https://static.test/-/version named no version");

    // In a deploy (no fallback) a /-/version 404 is another version: it fails after proofAttempts, not smokeAttempts.
    const asked: string[] = [];
    const strict = Object.assign(workers(root, fakeRunner(root).run), {
      smokeAttempts: 60,
      proofAttempts: 2,
      fetch: async (url: string) => {
        asked.push(url);
        return answer(404, undefined);
      },
    });
    await expect(strict.apply(STATIC, SHA)).rejects.toThrow(
      /\/-\/version answered 404: a version without the \/-\/version route answered, not .* after 2 attempts; no traffic moved/,
    );
    expect(asked).toHaveLength(2);
  });

  it("bounds a promotion step's smoke to stepSmokeAttempts, while the 0% smoke keeps its full budget", async () => {
    const sim = cloudflare(repository());
    sim.driver.smokeAttempts = 60;
    const honoured = sim.driver.fetch;
    let stepAttempts = 0;
    sim.driver.fetch = async (url, headers) => {
      if (!sim.timeline.some((line) => line.startsWith(`deploy ${VERSION}@10`)))
        return honoured(url, headers);
      stepAttempts += 1;
      return answer(503, VERSION, url);
    };
    await expect(sim.driver.apply(REGISTRY, SHA)).rejects.toThrow(/failed its smoke at 10%/);
    expect(stepAttempts).toBe(6);
    expect(sim.deployment()).toEqual({ [BEFORE]: 100 });
  });

  it("moves no traffic when the promotion's holds do not fit before the job's deadline", async () => {
    const sim = cloudflare(repository());
    // Ten minutes left: the holds take ten, plus the margin for the smokes and a rollback.
    sim.driver.env = { ...ENV, RUNWAY_DEPLOY_DEADLINE: String(600) };
    sim.driver.now = () => 0;
    await expect(sim.driver.apply(REGISTRY, SHA)).rejects.toThrow(
      `registry version ${VERSION} passed its 0% smoke but was not promoted: the job's deadline leaves 10 min, and the promotion holds 10 min; no traffic moved`,
    );
    expect(sim.timeline.filter((line) => line.startsWith("deploy"))).toEqual([
      `deploy ${BEFORE}@100 ${VERSION}@0`,
      `deploy ${BEFORE}@100`,
    ]);
    expect(sim.deployment()).toEqual({ [BEFORE]: 100 });
  });

  it("stops a step's smoke before the job's deadline and puts the previous version back", async () => {
    const sim = cloudflare(repository());
    const deadline = 14 * 60_000;
    let clock = 0;
    Object.assign(sim.driver, {
      env: { ...ENV, RUNWAY_DEPLOY_DEADLINE: String(deadline / 1000) },
      now: () => clock,
      smokeIntervalMs: 10_000,
      stepSmokeAttempts: 1000,
      sleep: async (ms: number) => {
        clock += ms;
      },
    });
    const honoured = sim.driver.fetch;
    sim.driver.fetch = async (url, headers) =>
      sim.timeline.some((line) => line.startsWith(`deploy ${VERSION}@50`))
        ? answer(503, VERSION, url)
        : honoured(url, headers);
    await expect(sim.driver.apply(REGISTRY, SHA)).rejects.toThrow(/failed its smoke at 50%/);
    // The smoke gave up a minute before the deadline, leaving the rollback its time.
    expect(clock).toBeLessThanOrEqual(deadline - 60_000);
    expect(clock).toBeGreaterThan(deadline - 2 * 60_000);
    expect(sim.timeline.at(-1)).toBe(`rollback ${BEFORE}`);
    expect(sim.deployment()).toEqual({ [BEFORE]: 100 });
  });

  it("reports a failed rollback together with the smoke failure, and says traffic may still be split", async () => {
    const sim = cloudflare(repository());
    const honoured = sim.driver.fetch;
    sim.driver.fetch = async (url, headers) =>
      sim.timeline.some((line) => line.startsWith(`deploy ${VERSION}@10`))
        ? answer(503, VERSION, url)
        : honoured(url, headers);
    const run = sim.driver.run;
    sim.driver.run = async (command, args, options) => {
      if (args[2] === "rollback") throw new Error("wrangler rollback failed: rate limited");
      return run(command, args, options);
    };
    const failure = sim.driver.apply(REGISTRY, SHA);
    await expect(failure).rejects.toThrow(RunwayDeployFailedError);
    await expect(failure).rejects.toThrow(
      new RegExp(
        `${VERSION} could NOT be rolled back to ${BEFORE} \\(wrangler rollback failed: rate limited\\); traffic may still be split between ${VERSION} and ${BEFORE}: ${VERSION} failed its smoke at 10%`,
      ),
    );
    expect(sim.deployment()).toEqual({ [VERSION]: 10, [BEFORE]: 90 });
  });
});

describe("CloudflareWorkersProviderDriver deploy log (STA-2860)", () => {
  /** The registry as runway.yaml ships it: an `api` member, 10/50/100 in production, one smoke URL. */
  const REGISTRY: DeployTarget = {
    ...WEB,
    settings: {
      members: {
        registry: {
          path: "workers/registry",
          preset: "api",
          ids: { REGISTRY_D1_DATABASE_ID: D1 },
          d1: ["stackra-registry"],
          optionalVars: ["REGISTRY_READ_ONLY"],
          secrets: ["REGISTRY_SIGNING_KEY"],
          smoke: [{ url: "https://npm.stackra.figentra.com/-/ping" }],
        },
      },
    },
  };
  const PING = "https://npm.stackra.figentra.com/-/ping";
  const TOKEN = "cf-api-token-value";
  const START = Date.UTC(2026, 10, 26, 12, 0, 0);

  /** The fake Cloudflare with the log captured, a fixed clock and the Cloudflare token set. */
  function logged(options: Parameters<typeof cloudflare>[1] = {}) {
    const sim = cloudflare(repository(), options);
    const lines: string[] = [];
    sim.driver.log = (line) => {
      lines.push(line);
    };
    sim.driver.now = () => START;
    sim.driver.env = { ...ENV, CLOUDFLARE_API_TOKEN: TOKEN };
    return { ...sim, lines, phases: () => lines.filter((line) => line.startsWith("runway: ")) };
  }

  it("prints one line per phase: upload, version id, each smoke attempt, each step with its hold", async () => {
    const { driver, phases } = logged();
    await driver.apply(REGISTRY, SHA);
    const step = (percent: number): string[] => [
      `runway: registry: smoke ${VERSION} at ${percent}%`,
      `runway: registry: smoke ${PING} attempt 1/6: ok`,
      `runway: registry: smoke ${VERSION} at ${percent}% passed`,
    ];
    expect(phases()).toEqual([
      "runway: registry: build (turbo run build --filter=./workers/registry)",
      "runway: registry: apply the D1 migrations of stackra-registry",
      "runway: registry: upload a version (wrangler versions upload)",
      `runway: registry: version ${VERSION} uploaded`,
      `runway: registry: stage ${VERSION} at 0% beside ${BEFORE} at 100% for its smoke`,
      `runway: registry: 0% smoke of ${VERSION}`,
      `runway: registry: smoke ${PING} attempt 1/3: ok`,
      `runway: registry: 0% smoke of ${VERSION} passed`,
      `runway: registry: rollout step 1/3: ${VERSION} at 10%, ${BEFORE} at 90%`,
      "runway: registry: hold 10% for 5 min (until 2026-11-26T12:05:00.000Z)",
      ...step(10),
      `runway: registry: rollout step 2/3: ${VERSION} at 50%, ${BEFORE} at 50%`,
      "runway: registry: hold 50% for 5 min (until 2026-11-26T12:05:00.000Z)",
      ...step(50),
      `runway: registry: rollout step 3/3: ${VERSION} at 100%`,
      ...step(100),
      `runway: registry: ${VERSION} serves 100%`,
    ]);
  });

  it("streams each command's output line by line with every secret and the Cloudflare token masked", async () => {
    const { driver, lines } = logged();
    const run = driver.run;
    driver.run = async (command, args, options) => {
      if (command !== "git") {
        options.onLine?.(`wrangler ${args[2] ?? ""}: signing with signing-key-value`);
        options.onLine?.(`auth: Bearer ${TOKEN}`);
      }
      return run(command, args, options);
    };
    await driver.apply(REGISTRY, SHA);
    const streamed = lines.filter((line) => line.startsWith("  | "));
    expect(streamed).toContain("  | wrangler versions: signing with ***");
    expect(streamed).toContain("  | auth: Bearer ***");
    // Build, migrations, upload, the 0% stage, three steps; each printed two lines.
    expect(streamed).toHaveLength(2 * 7);
    expect(lines.join("\n")).not.toMatch(/signing-key-value|cf-api-token-value/);
  });

  it("masks a secret in a failed command's error, and prints the failure", async () => {
    const { driver, lines } = logged();
    const run = driver.run;
    driver.run = async (command, args, options) => {
      if (args[3] === "upload")
        throw new Error("wrangler versions failed: bad key signing-key-value");
      return run(command, args, options);
    };
    const failure = driver.apply(REGISTRY, SHA);
    await expect(failure).rejects.toThrow("wrangler versions failed: bad key ***");
    expect(lines.at(-1)).toBe("runway: registry: upload a version (wrangler versions upload)");
  });

  it("prints each failed smoke attempt, taking the version out after a failed 0% smoke", async () => {
    const { driver, phases } = logged({ broken: [VERSION] });
    await expect(driver.apply(REGISTRY, SHA)).rejects.toThrow(/failed its 0% smoke/);
    // The last lines: no step is printed after the version left the deployment.
    expect(phases().slice(-5)).toEqual([
      `runway: registry: 0% smoke of ${VERSION}`,
      `runway: registry: smoke ${PING} attempt 1/3: answered 503`,
      `runway: registry: smoke ${PING} attempt 2/3: answered 503`,
      `runway: registry: smoke ${PING} attempt 3/3: answered 503`,
      `runway: registry: 0% smoke failed: ${PING} answered 503 after 3 attempts; take ${VERSION} out of the deployment, no traffic moved`,
    ]);
  });

  it("prints the rollback after a failed step, and its result", async () => {
    const { driver, phases, timeline } = logged();
    const honoured = driver.fetch;
    driver.fetch = async (url, headers) =>
      timeline.some((line) => line.startsWith(`deploy ${VERSION}@10`))
        ? answer(503, VERSION, url)
        : honoured(url, headers);
    await expect(driver.apply(REGISTRY, SHA)).rejects.toThrow(RunwayDeployFailedError);
    const failed = `${VERSION} failed its smoke at 10% (${PING} answered 503 after 6 attempts)`;
    expect(phases().slice(-3)).toEqual([
      `runway: registry: smoke ${PING} attempt 6/6: answered 503`,
      `runway: registry: roll back to ${BEFORE}: ${failed}`,
      `runway: registry: ${VERSION} rolled back to ${BEFORE}`,
    ]);
  });

  it("prints a line when verify smokes and when rollback returns each member", async () => {
    const root = repository();
    const { run } = fakeRunner(root);
    const lines: string[] = [];
    const driver = Object.assign(workers(root, run), {
      log: (line: string) => {
        lines.push(line);
      },
    });
    const record = { target: WEB.id, sha: SHA, reference: `registry=${VERSION},static=${VERSION}` };
    await driver.verify(WEB, record);
    await driver.rollback(WEB, { ...record, sha: OLD });
    expect(lines).toEqual([
      `runway: registry: verify ${VERSION} (${SHA})`,
      "runway: registry: smoke https://npm.stackra.figentra.com/-/ping attempt 1/3: ok",
      `runway: static: verify ${VERSION} (${SHA})`,
      "runway: static: smoke https://static.test/schemas/index.json attempt 1/3: ok",
      `runway: registry: roll back to ${VERSION} (${OLD})`,
      `runway: registry: rolled back to ${VERSION}`,
      `runway: static: roll back to ${VERSION} (${OLD})`,
      `runway: static: rolled back to ${VERSION}`,
    ]);
  });

  it("masks a smoke bearer in a verify line, without an apply before it", async () => {
    const root = repository();
    const { run } = fakeRunner(root);
    const lines: string[] = [];
    const bearer = "turbo-bearer-value";
    const cache: DeployTarget = {
      ...WEB,
      settings: {
        members: {
          cache: {
            path: "workers/registry",
            preset: "api",
            smoke: [{ url: "https://cache.test/v8/artifacts/status", bearer: "TURBO_TOKEN" }],
          },
        },
      },
    };
    const driver = Object.assign(workers(root, run), {
      env: { ...ENV, TURBO_TOKEN: bearer },
      fetch: async () => {
        throw new Error(`refused Bearer ${bearer}`);
      },
      log: (line: string) => {
        lines.push(line);
      },
    });
    const health = await driver.verify(cache, {
      target: WEB.id,
      sha: SHA,
      reference: `cache=${VERSION}`,
    });
    expect(health.status).toBe(HealthStatus.Down);
    expect(lines).toContain(
      "runway: cache: smoke https://cache.test/v8/artifacts/status attempt 1/3: failed: refused Bearer ***",
    );
    expect(lines.join("\n")).not.toContain(bearer);
  });

  it("writes to standard error by default", () => {
    const write = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    try {
      new CloudflareWorkersProviderDriver().log("runway: registry: a line");
      expect(write).toHaveBeenCalledWith("runway: registry: a line\n");
    } finally {
      write.mockRestore();
    }
  });
});

/** A runner recording each call (with the env it got), the rendered config at each upload, and answering wrangler. */
function serviceRunner(root: string): {
  run: CommandRunner;
  calls: string[];
  configs: Record<string, unknown>[];
  envs: Readonly<Record<string, string>>[];
} {
  const calls: string[] = [];
  const configs: Record<string, unknown>[] = [];
  const envs: Readonly<Record<string, string>>[] = [];
  const run: CommandRunner = async (command, args, options) => {
    const where = (options.cwd ?? ".").replace(root, "<root>");
    const at = args.indexOf("--secrets-file");
    const file = at === -1 ? undefined : args[at + 1];
    const shown = args.map((arg, index) =>
      index === at + 1 && at !== -1 ? "<secrets-file>" : arg,
    );
    calls.push(
      `${where}$ ${[command, ...shown].join(" ")}${file === undefined ? "" : ` <<< ${readFileSync(file, "utf8")}`}`,
    );
    if (options.env !== undefined) envs.push(options.env);
    if (command === "git") return `${SHA}\n`;
    const config = args.indexOf("--config");
    if (config !== -1 && (args.includes("upload") || args[2] === "deploy"))
      configs.push(
        JSON.parse(readFileSync(join(options.cwd ?? "", args[config + 1] ?? ""), "utf8")) as Record<
          string,
          unknown
        >,
      );
    if (args.includes("upload")) return `Worker Version ID: ${VERSION}\n`;
    if (args[2] === "deploy") return `Current Version ID: ${VERSION}\n`;
    if (args.includes("status"))
      return JSON.stringify({ versions: [{ version_id: BEFORE, percentage: 100 }] });
    if (args.includes("list")) return deployments(SHA);
    return "";
  };
  return { run, calls, configs, envs };
}

describe("CloudflareWorkersProviderDriver (a generated service member, ADR 0542)", () => {
  const FACTS_TEXT = readFileSync(
    new URL(
      "../../../core/constants/__tests__/fixtures/worker-build-facts.fixture.json",
      import.meta.url,
    ),
    "utf8",
  );
  const ACCOUNT = "0123456789abcdef0123456789abcdef";
  const DIRECT_URL = "postgres://migrator:canary-direct-pw@db.internal:5432/app";

  const TARGET: DeployTarget = {
    id: "staging/services",
    environment: "staging",
    kind: "services",
    destination: "cloudflare-workers",
    settings: {
      compatibilityDate: "2026-10-06",
      members: {
        example: {
          path: "services/example",
          customDomains: ["api.acme.example.com"],
          // These tests smoke the service on its own host; the private default has its own tests (STA-3827).
          public: true,
          publicReason: "The ADR 0542 tests smoke the service on its own Custom Domain",
          service: {
            hyperdrive: { id: "EXAMPLE_HYPERDRIVE_ID" },
            buckets: { FILES: "EXAMPLE_FILES_BUCKET" },
            kv: { CACHE: "EXAMPLE_CACHE_KV_ID" },
          },
        },
      },
    },
    scope: {},
  };

  const SERVICE_ENV: Record<string, string> = {
    EXAMPLE_HYPERDRIVE_ID: "aaaabbbbccccddddeeeeffff00001111",
    EXAMPLE_FILES_BUCKET: "acme-example-files",
    EXAMPLE_CACHE_KV_ID: "fedcba9876543210fedcba9876543210",
    STACKRA_DIRECT_DATABASE_URL: DIRECT_URL,
    NOTES_API_KEY: "canary-notes-key",
    STACKRA_EDGE_SIGNING_KEYS: "canary-edge-keys",
    CLOUDFLARE_ACCOUNT_ID: ACCOUNT,
    CLOUDFLARE_API_TOKEN_READ: "canary-read-token",
  };

  /** A repository holding the example service with gen's facts already exported. */
  function serviceRepository(): string {
    const root = mkdtempSync(join(tmpdir(), "runway-worker-service-"));
    mkdirSync(join(root, "services/example/.stackra/worker"), { recursive: true });
    writeFileSync(join(root, "services/example/.stackra/worker/stackra-worker.json"), FACTS_TEXT);
    return root;
  }

  /** The provider over the service repository; `live` is what Cloudflare reports of the Worker's Durable Objects. */
  function service(
    root: string,
    run: CommandRunner,
    live: { scripts: unknown[]; namespaces: unknown[] },
    env: Record<string, string> = SERVICE_ENV,
  ): {
    driver: CloudflareWorkersProviderDriver;
    reads: string[];
    smoked: string[];
    lines: string[];
  } {
    const reads: string[] = [];
    const smoked: string[] = [];
    const lines: string[] = [];
    const driver = Object.assign(new CloudflareWorkersProviderDriver(), {
      root,
      run,
      env,
      fetch: async (url: string) => {
        smoked.push(url);
        return answer(200, VERSION, url);
      },
      resolveHost: async () => ({ found: true }),
      read: async (path: string) => {
        reads.push(path);
        return (path.includes("/durable_objects/")
          ? live.namespaces
          : live.scripts) as unknown as Record<string, unknown>;
      },
      smokeAttempts: 2,
      smokeIntervalMs: 0,
      log: (line: string) => lines.push(line),
    });
    return { driver, reads, smoked, lines };
  }

  /** Every Durable Object class of the facts already live, the realtime one tagged last. */
  const ALL_LIVE = {
    scripts: [{ id: "example-staging", migration_tag: "RealtimeRoomObject-v1" }],
    namespaces: [
      { script: "example-staging", class: "LockObject" },
      { script: "example-staging", class: "RealtimeRoomObject" },
      { script: "someone-else", class: "CacheObject" },
    ],
  };

  it("plans: dependencies, export, migrate by reference, upload with the rendered config, stage, promote, triggers", () => {
    const steps = service(".", serviceRunner(".").run, ALL_LIVE)
      .driver.plan(TARGET, SHA)
      .map((step) => `${step.cwd ?? "."}$ ${[step.command, ...step.args].join(" ")}`);
    expect(steps).toEqual([
      ".$ pnpm turbo run build --filter=./services/example^...",
      ".$ pnpm exec stackra runway workers:export --env staging --member example",
      "services/example$ pnpm exec stackra db migrate --env staging",
      `services/example$ pnpm exec wrangler versions upload --config .stackra/worker/wrangler.deploy.json --message ${SHA} --secrets-file <secrets-file>`,
      `services/example$ pnpm exec wrangler versions deploy $SERVING@100 $VERSION@0 --message ${SHA} (0% smoke) --yes --name example-staging`,
      `services/example$ pnpm exec wrangler versions deploy $VERSION@100 --message ${SHA} --yes --name example-staging`,
      "services/example$ pnpm exec wrangler triggers deploy --config .stackra/worker/wrangler.deploy.json",
    ]);
  });

  it("migrates over the direct URL before the upload, renders the whole config and keeps the staged rollout when every class is live", async () => {
    const root = serviceRepository();
    const { run, calls, configs, envs } = serviceRunner(root);
    const { driver, smoked, lines } = service(root, run, ALL_LIVE);
    const record = await driver.apply(TARGET, SHA);

    expect(record).toEqual({
      target: "staging/services",
      sha: SHA,
      reference: `example=${VERSION}`,
    });
    const migrate = calls.findIndex((call) => call.includes("stackra db migrate"));
    const upload = calls.findIndex((call) => call.includes("versions upload"));
    expect(migrate).toBeGreaterThan(-1);
    expect(migrate).toBeLessThan(upload);
    // The direct URL reaches the migrator in its environment only: never an argument or a printed line.
    expect(envs).toContainEqual({ DATABASE_DIRECT_URL: DIRECT_URL });
    expect([...calls, ...lines].some((line) => line.includes("canary-direct-pw"))).toBe(false);
    // gen's secrets ride the version; the migrations URL does not.
    expect(calls[upload]).toContain(
      '<<< {"NOTES_API_KEY":"canary-notes-key","STACKRA_EDGE_SIGNING_KEYS":"canary-edge-keys"}',
    );
    expect(configs[0]).toMatchObject({
      name: "example-staging",
      main: "../entry/worker.ts",
      compatibility_date: "2026-10-06",
      compatibility_flags: ["nodejs_compat"],
      routes: [{ pattern: "api.acme.example.com", custom_domain: true }],
      hyperdrive: [{ binding: "HYPERDRIVE", id: "aaaabbbbccccddddeeeeffff00001111" }],
      version_metadata: { binding: "CF_VERSION_METADATA" },
      triggers: { crons: ["* * * * *"] },
      migrations: [
        { tag: "LockObject-v1", new_sqlite_classes: ["LockObject"] },
        { tag: "RealtimeRoomObject-v1", new_sqlite_classes: ["RealtimeRoomObject"] },
      ],
    });
    // Every class is live: the version is staged and promoted (with the Worker named), then the triggers follow.
    expect(calls.filter((call) => call.includes("versions deploy"))).toEqual([
      `<root>/services/example$ pnpm exec wrangler versions deploy ${BEFORE}@100 ${VERSION}@0 --message ${SHA} (0% smoke) --yes --name example-staging`,
      `<root>/services/example$ pnpm exec wrangler versions deploy ${VERSION}@100 --message ${SHA} --yes --name example-staging`,
    ]);
    expect(calls.at(-1)).toBe(
      "<root>/services/example$ pnpm exec wrangler triggers deploy --config .stackra/worker/wrangler.deploy.json",
    );
    // The smoke is the service probes on the Custom Domain.
    expect(new Set(smoked)).toEqual(
      new Set(["https://api.acme.example.com/healthz", "https://api.acme.example.com/readyz"]),
    );
    // The rendered config, with its ids, is gone after the upload.
    expect(existsSync(join(root, "services/example/.stackra/worker/wrangler.deploy.json"))).toBe(
      false,
    );
  });

  it("deploys at 100% with wrangler deploy when a Durable Object class is new, and smokes the result", async () => {
    const root = serviceRepository();
    const { run, calls, configs } = serviceRunner(root);
    const { driver, smoked } = service(root, run, {
      scripts: [{ id: "example-staging", migration_tag: "LockObject-v1" }],
      namespaces: [{ script: "example-staging", class: "LockObject" }],
    });
    await driver.apply(TARGET, SHA);
    expect(calls.some((call) => call.includes("versions"))).toBe(false);
    expect(calls.some((call) => call.includes("wrangler deploy --config"))).toBe(true);
    const migrations = (configs[0]?.["migrations"] ?? []) as { tag: string }[];
    expect(migrations.map((migration) => migration.tag)).toEqual([
      "LockObject-v1",
      "RealtimeRoomObject-v1",
    ]);
    expect(smoked.length).toBeGreaterThan(0);
  });

  it("refuses unset ids, the migrations URL and a missing Custom Domain before anything ships", async () => {
    const root = serviceRepository();
    const { run, calls } = serviceRunner(root);
    const { EXAMPLE_CACHE_KV_ID: _kv, STACKRA_DIRECT_DATABASE_URL: _direct, ...env } = SERVICE_ENV;
    const settings = TARGET.settings as { members: { example: Record<string, unknown> } };
    const bare = {
      ...TARGET,
      settings: {
        ...TARGET.settings,
        members: { example: { ...settings.members.example, customDomains: undefined } },
      },
    };
    const refused = await service(root, run, ALL_LIVE, env)
      .driver.apply(bare, SHA)
      .catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(RunwayInvalidError);
    const message = (refused as Error).message;
    expect(message).toContain("EXAMPLE_CACHE_KV_ID");
    expect(message).toContain("STACKRA_DIRECT_DATABASE_URL");
    expect(message).toContain("customDomains");
    expect(calls.filter((call) => !call.includes("git rev-parse"))).toEqual([]);
  });

  it("refuses a gen secret no runway declares and the job lacks, before anything ships", async () => {
    const root = serviceRepository();
    const { run, calls } = serviceRunner(root);
    const { STACKRA_EDGE_SIGNING_KEYS: _keys, ...env } = SERVICE_ENV;
    const { driver } = service(root, run, ALL_LIVE, env);
    // The member runway declares only one of the two secrets gen found in the service.
    driver.runways = {
      root: {
        project: "acme",
        environments: { staging: { destinations: { services: "cloudflare-workers" } } },
        providers: { github: { org: "acme", repo: "platform" } },
      },
      members: [{ member: "example", folder: "services", runway: { secrets: ["NOTES_API_KEY"] } }],
    };
    driver.ci = true;
    const refused = await driver.apply(TARGET, SHA).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(RunwayInvalidError);
    expect((refused as Error).message).toContain("STACKRA_EDGE_SIGNING_KEYS");
    expect((refused as Error).message).not.toContain("canary-notes-key");
    expect(calls.filter((call) => !call.includes("git rev-parse"))).toEqual([]);
  });

  it("refuses Durable Objects it cannot read the live classes of, and a build with no facts", async () => {
    const root = serviceRepository();
    const { CLOUDFLARE_API_TOKEN_READ: _token, ...env } = SERVICE_ENV;
    await expect(
      service(root, serviceRunner(root).run, ALL_LIVE, env).driver.apply(TARGET, SHA),
    ).rejects.toThrow(/CLOUDFLARE_API_TOKEN_READ/);
    const empty = mkdtempSync(join(tmpdir(), "runway-worker-service-"));
    await expect(
      service(empty, serviceRunner(empty).run, ALL_LIVE).driver.apply(TARGET, SHA),
    ).rejects.toThrow(/stackra runway workers:export --env staging --member example/);
  });

  it("asks the injected exporter for the facts and refuses facts in another shape", async () => {
    const root = serviceRepository();
    const asked: string[] = [];
    const { driver } = service(root, serviceRunner(root).run, ALL_LIVE);
    driver.exportWorker = async (at, member) => {
      asked.push(`${at === root ? "<root>" : at}:${member}`);
      return JSON.parse(FACTS_TEXT) as never;
    };
    await driver.apply(TARGET, SHA);
    expect(asked).toEqual(["<root>:services/example"]);

    driver.exportWorker = async () => ({ ...JSON.parse(FACTS_TEXT), version: 2 }) as never;
    await expect(driver.apply(TARGET, SHA)).rejects.toBeInstanceOf(RunwayInvalidError);
  });

  it("refuses a private service's own Custom Domain before it plans or ships, naming the fix (STA-3827)", async () => {
    const settings = TARGET.settings as { members: { example: Record<string, unknown> } };
    const { public: _public, publicReason: _reason, ...example } = settings.members.example;
    const closed = { ...TARGET, settings: { ...TARGET.settings, members: { example } } };
    const root = serviceRepository();
    const { run, calls } = serviceRunner(root);
    const { driver } = service(root, run, ALL_LIVE);
    expect(() => driver.plan(closed, SHA)).toThrow(/example is a private service behind/);
    const refused = await driver.apply(closed, SHA).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(RunwayInvalidError);
    expect((refused as RunwayInvalidError).issues).toContainEqual(
      expect.objectContaining({ path: "targets.cloudflare-workers.members.example.customDomains" }),
    );
    expect(calls.filter((call) => !call.includes("git rev-parse"))).toEqual([]);
    // A rollback is never blocked by the rule: the runway may predate the gateway.
    await driver.rollback(closed, { target: TARGET.id, sha: OLD, reference: `example=${BEFORE}` });
    expect(calls.some((call) => call.includes(`wrangler rollback ${BEFORE}`))).toBe(true);
  });

  it("renders a private service with workers.dev and Preview URLs off and no route (STA-3827)", async () => {
    const settings = TARGET.settings as { members: { example: Record<string, unknown> } };
    const {
      public: _public,
      publicReason: _reason,
      customDomains: _domains,
      ...example
    } = settings.members.example;
    // The gateway is off here, so only the service ships: what is proved is the private member's own config, whatever
    // reaches it. With the gateway on, the gateway ships first and its smoke needs its API host (the gateway tests).
    const closed = {
      ...TARGET,
      settings: {
        ...TARGET.settings,
        members: {
          example: { ...example, smoke: [{ url: "https://api.acme.example.com/example/healthz" }] },
        },
        gateway: { enabled: false },
      },
    };
    const root = serviceRepository();
    const { run, configs } = serviceRunner(root);
    await service(root, run, ALL_LIVE).driver.apply(closed, SHA);
    expect(configs[0]).toMatchObject({ workers_dev: false, preview_urls: false });
    expect(configs[0]).not.toHaveProperty("routes");
  });

  it("names the Worker in current and rollback, since a service keeps no wrangler.jsonc", async () => {
    const root = serviceRepository();
    const { run, calls } = serviceRunner(root);
    const { driver } = service(root, run, ALL_LIVE);
    expect(await driver.current(TARGET)).toBe(SHA);
    await driver.rollback(TARGET, { target: TARGET.id, sha: OLD, reference: `example=${BEFORE}` });
    expect(calls).toEqual([
      "<root>/services/example$ pnpm exec wrangler deployments list --json --name example-staging",
      `<root>/services/example$ pnpm exec wrangler rollback ${BEFORE} --message ${OLD} --name example-staging`,
    ]);
  });
});

describe("CloudflareWorkersProviderDriver (Durable Object migration tags, ADR 0542)", () => {
  it("keeps the staged rollout of a hand-written member whose last migration tag is already live", async () => {
    const root = repository();
    writeFileSync(
      join(root, "workers/registry/wrangler.jsonc"),
      `{ "name": "stackra-registry", "migrations": [{ "tag": "v1" }, { "tag": "v2" }] }`,
    );
    const plain = { ...WEB, settings: { members: { registry: REGISTRY_SMOKED } } };
    const env = {
      CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
      CLOUDFLARE_API_TOKEN_READ: "read-token",
    };
    const live = (tag: string) =>
      Object.assign(workers(root, fakeRunner(root).run, { env }), {
        read: async () =>
          [{ id: "stackra-registry", migration_tag: tag }] as unknown as Record<string, unknown>,
        sleep: async () => {},
      });

    const applied = fakeRunner(root);
    await Object.assign(live("v2"), { run: applied.run }).apply(plain, SHA);
    expect(applied.calls.some((call) => call.includes("versions upload"))).toBe(true);

    const pending = fakeRunner(root);
    await Object.assign(live("v1"), { run: pending.run }).apply(plain, SHA);
    expect(pending.calls.some((call) => call.includes("versions"))).toBe(false);
    expect(pending.calls.some((call) => call.includes("wrangler deploy"))).toBe(true);

    // A live tag that cannot be read (a token without the scope) keeps the old safe path: 100% with wrangler deploy.
    const unread = fakeRunner(root);
    await Object.assign(live("v2"), {
      run: unread.run,
      read: async () => {
        throw new Error("Cloudflare answered 403 to GET /accounts/x/workers/scripts");
      },
    }).apply(plain, SHA);
    expect(unread.calls.some((call) => call.includes("versions"))).toBe(false);
    expect(unread.calls.some((call) => call.includes("wrangler deploy"))).toBe(true);
  });
});

/**
 * A fake account over `root`: the Worker does not exist yet when `missing` (`wrangler deployments status` fails
 * with Cloudflare's code 10007, as for the docs Worker in run 47927881254). `deployed` holds the config each
 * `wrangler deploy` read.
 */
function account(
  root: string,
  missing: boolean,
): { run: CommandRunner; calls: string[]; deployed: Record<string, unknown>[] } {
  const inner = fakeRunner(root);
  const deployed: Record<string, unknown>[] = [];
  const run: CommandRunner = async (command, args, options) => {
    if (missing && args.includes("deployments") && args.includes("status"))
      throw new Error("This Worker does not exist on your account. [code: 10007]");
    if (args[2] === "deploy")
      deployed.push(
        JSON.parse(readFileSync(join(options.cwd ?? "", "wrangler.jsonc"), "utf8")) as Record<
          string,
          unknown
        >,
      );
    return inner.run(command, args, options);
  };
  return { run, calls: inner.calls, deployed };
}

describe("CloudflareWorkersProviderDriver first deploy and Custom Domains (STA-3722)", () => {
  /** The static member as runway.yaml ships it: two Custom Domains, both smoked, its version proved by route. */
  const STATIC_MEMBER = {
    path: "workers/static",
    customDomains: ["static.example.com", "static.stackra.example.com"],
    smoke: [
      { url: "https://static.example.com/schemas/index.json" },
      { url: "https://static.stackra.example.com/schemas/index.json" },
    ],
    versionProof: "route",
  };

  const STATIC: DeployTarget = {
    ...WEB,
    settings: { defaults: { rollout: [100] }, members: { static: STATIC_MEMBER } },
  };

  it("creates a Worker that does not exist with wrangler deploy, attaching its Custom Domains, then smokes it", async () => {
    const root = repository();
    const { run, calls, deployed } = account(root, true);
    const lines: string[] = [];
    const smoked: string[] = [];
    const driver = Object.assign(workers(root, run), {
      // Neither host has a record yet: the first deploy attaches both.
      resolveHost: async () => ({ found: false }),
      log: (line: string) => lines.push(line),
    });
    const fetch = driver.fetch;
    driver.fetch = async (url, headers) => {
      smoked.push(`${new URL(url).host}${new URL(url).pathname}`);
      return fetch(url, headers);
    };

    expect(await driver.apply(STATIC, SHA)).toEqual({
      target: WEB.id,
      sha: SHA,
      reference: `static=${VERSION}`,
    });
    // No version upload (wrangler refuses one for a Worker that does not exist) and no traffic split.
    expect(calls.filter((call) => call.includes("wrangler"))).toEqual([
      `<root>/workers/static$ pnpm exec wrangler deploy --message ${SHA}`,
    ]);
    // The rendered config carries both Custom Domains, which `wrangler deploy` attaches.
    expect(deployed[0]?.["routes"]).toEqual([
      { pattern: "static.example.com", custom_domain: true },
      { pattern: "static.stackra.example.com", custom_domain: true },
    ]);
    // The new version proves itself on both hosts after the deploy.
    expect(smoked).toEqual(
      expect.arrayContaining([
        "static.example.com/-/version",
        "static.stackra.example.com/-/version",
      ]),
    );
    expect(lines).toEqual(
      expect.arrayContaining([
        "runway: static: the Worker does not exist yet: its first deploy creates it (wrangler deploy)",
        "runway: static: static.example.com has no DNS record yet: the first deploy attaches it as a Custom Domain",
        "runway: static: first deploy at 100% (wrangler deploy: the Worker does not exist yet; it creates it and attaches its Custom Domains)",
        `runway: static: smoke ${VERSION} after its first deploy`,
        `runway: static: ${VERSION} serves 100%`,
      ]),
    );

    // A first deploy carries the vars and the secrets file, as a version upload does.
    const registry = account(root, true);
    const only = Object.assign(workers(root, registry.run), { only: ["registry"] });
    await only.apply(WEB, SHA);
    expect(registry.calls).toContain(
      `<root>/workers/registry$ pnpm exec wrangler deploy --message ${SHA} --var REGISTRY_READ_ONLY: --secrets-file <secrets-file> <<< {"REGISTRY_SIGNING_KEY":"signing-key-value"}`,
    );
    expect(registry.calls.some((call) => call.includes("versions"))).toBe(false);
  });

  it("keeps the staged 0% flow for a Worker that exists and whose Custom Domains resolve", async () => {
    const root = repository();
    const { run, calls } = account(root, false);
    await workers(root, run).apply(STATIC, SHA);
    expect(calls.filter((call) => call.includes("wrangler") && !call.includes("status"))).toEqual([
      `<root>/workers/static$ pnpm exec wrangler versions upload --message ${SHA}`,
      `<root>/workers/static$ pnpm exec wrangler versions deploy ${BEFORE}@100 ${VERSION}@0 --message ${SHA} (0% smoke) --yes`,
      `<root>/workers/static$ pnpm exec wrangler versions deploy ${VERSION}@100 --message ${SHA} --yes`,
    ]);
  });

  it("refuses a Custom Domain with no DNS record on a Worker that exists, before anything ships", async () => {
    // Run 47914184035: static.figentra.com was declared but never attached, so its 0% smoke failed 60 times.
    const root = repository();
    const { run, calls } = account(root, false);
    const driver = Object.assign(workers(root, run), {
      resolveHost: async (host: string) => ({ found: host !== "static.example.com" }),
    });
    const failure = driver.apply(STATIC, SHA);
    await expect(failure).rejects.toThrow(RunwayInvalidError);
    await expect(failure).rejects.toThrow(
      /static\.example\.com has no DNS record.*The owner attaches static\.example\.com as a Custom Domain of the Worker/,
    );
    await expect(failure).rejects.toMatchObject({
      issues: [{ path: "targets.cloudflare-workers.members.static.customDomains" }],
    });
    // Only the checkout and the read of the Worker's deployment ran: nothing built, uploaded or moved.
    expect(calls).toEqual([
      ".$ git rev-parse HEAD",
      "<root>/workers/static$ pnpm exec wrangler deployments status --json",
    ]);
  });

  it("attaches a Custom Domain with no DNS record on a Worker that exists through the custom-domain API, then ships (STA-3856)", async () => {
    // Runway owns the records of the hosts it provisions (owner, 9 Dec 2026): attaching the domain makes its record.
    const root = repository();
    const { run, calls } = account(root, false);
    const lines: string[] = [];
    const attached: string[] = [];
    const driver = Object.assign(
      workers(root, run, {
        env: {
          ...ENV,
          CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
          CLOUDFLARE_API_TOKEN: "deploy-token",
        },
      }),
      {
        resolveHost: async (host: string) => ({ found: host !== "static.example.com" }),
        attachDomain: async (id: string, hostname: string, service: string, token: string) => {
          attached.push(
            `${id} ${hostname} -> ${service} (${token === "deploy-token" ? "deploy token" : "?"})`,
          );
        },
        log: (line: string) => lines.push(line),
      },
    );

    await driver.apply(STATIC, SHA);
    // Only the domain with no record is attached, to the Worker its rendered wrangler.jsonc names.
    expect(attached).toEqual([
      "0123456789abcdef0123456789abcdef static.example.com -> stackra-static (deploy token)",
    ]);
    expect(lines).toContain(
      "runway: static: static.example.com has no DNS record: attach it as a Custom Domain of stackra-static (Workers custom-domain API; Cloudflare adds its proxied record)",
    );
    // The staged 0% flow goes on as for any Worker that exists.
    expect(calls.some((call) => call.includes("versions upload"))).toBe(true);
  });

  it("attaches nothing when another Custom Domain is refused (STA-3856)", async () => {
    const root = repository();
    const { run } = account(root, false);
    const attached: string[] = [];
    const driver = Object.assign(
      workers(root, run, {
        env: {
          ...ENV,
          CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
          CLOUDFLARE_API_TOKEN: "deploy-token",
        },
      }),
      {
        resolveHost: async (host: string) =>
          host === "static.example.com"
            ? { found: false }
            : { cname: "cname.mintlify.builders", found: true },
        attachDomain: async (_id: string, hostname: string) => {
          attached.push(hostname);
        },
      },
    );
    await expect(driver.apply(STATIC, SHA)).rejects.toThrow(RunwayInvalidError);
    expect(attached).toEqual([]);
  });

  it("refuses a Custom Domain that is a CNAME to another host, on a first deploy too: wrangler would replace it", async () => {
    // docs.stackra.figentra.com still points at Mintlify; wrangler without a terminal overrides such a record.
    for (const missing of [true, false]) {
      const root = repository();
      const { run, calls } = account(root, missing);
      const driver = Object.assign(workers(root, run), {
        resolveHost: async (host: string) =>
          host === "static.example.com"
            ? { cname: "cname.mintlify.builders", found: true }
            : { found: true },
      });
      await expect(driver.apply(STATIC, SHA)).rejects.toThrow(
        "The owner deletes the record (CNAME static.example.com -> cname.mintlify.builders), then re-runs the deploy",
      );
      expect(
        calls.some(
          (call) => call.includes("turbo") || call.includes("deploy --") || call.includes("upload"),
        ),
      ).toBe(false);
    }
  });

  it("goes on when a lookup fails for another reason, saying so", async () => {
    const root = repository();
    const { run, calls } = account(root, false);
    const lines: string[] = [];
    const driver = Object.assign(workers(root, run), {
      resolveHost: async () => ({ found: undefined }),
      log: (line: string) => lines.push(line),
    });
    await driver.apply(STATIC, SHA);
    expect(lines).toContain(
      "runway: static: could not resolve static.example.com; its smoke will tell",
    );
    expect(calls.some((call) => call.includes("versions upload"))).toBe(true);
  });

  it("refuses a smoke URL on a host the member does not declare, before anything ships", async () => {
    const root = repository();
    const { run, calls } = account(root, false);
    const stray: DeployTarget = {
      ...STATIC,
      settings: {
        members: {
          static: { ...STATIC_MEMBER, smoke: [{ url: "https://static.other.example.com/x" }] },
        },
      },
    };
    await expect(workers(root, run).apply(stray, SHA)).rejects.toThrow(
      "https://static.other.example.com/x is on none of the member's Custom Domains (static.example.com, static.stackra.example.com): smoke a host the Worker declares",
    );
    expect(calls).toEqual([".$ git rev-parse HEAD"]);
  });
});

describe("CloudflareWorkersProviderDriver config and retries (STA-3696)", () => {
  /** The `WEB` target with the registry's REGISTRY_READ_ONLY required instead of optional. */
  const required: DeployTarget = {
    ...WEB,
    settings: {
      ...WEB.settings,
      members: {
        registry: {
          path: "workers/registry",
          ids: { REGISTRY_D1_DATABASE_ID: D1 },
          d1: ["stackra-registry"],
          vars: ["REGISTRY_REVIEW_EMAIL"],
          secrets: ["REGISTRY_SIGNING_KEY"],
          smoke: [{ url: "https://npm.stackra.figentra.com/-/ping" }],
        },
      },
    },
  };

  /** The Tanel fault: a config value the Worker reads was never passed. The deploy stops, naming it. */
  it("refuses a required var that the deploy job does not hold, before anything ships", async () => {
    const root = repository();
    const { run, calls } = fakeRunner(root);
    const refusal = await workers(root, run)
      .apply(required, SHA)
      .catch((error: unknown) => error);

    expect(refusal).toBeInstanceOf(RunwayInvalidError);
    expect((refusal as RunwayInvalidError).issues).toContainEqual({
      path: "targets.cloudflare-workers.members.registry.vars",
      message: expect.stringContaining("Set REGISTRY_REVIEW_EMAIL in the deploy job's environment"),
    });
    expect(calls.some((call) => call.includes("versions upload"))).toBe(false);
  });

  /** Set, the same var rides the upload as a `--var`. */
  it("passes a required var once the deploy job holds it", async () => {
    const root = repository();
    const { run, calls } = fakeRunner(root);
    await workers(root, run, {
      env: { ...ENV, REGISTRY_REVIEW_EMAIL: "review@example.test" },
    }).apply(required, SHA);

    expect(
      calls.some((call) => call.includes("--var REGISTRY_REVIEW_EMAIL:review@example.test")),
    ).toBe(true);
  });

  /** A transient platform answer is retried with a logged reason, and the deploy completes. */
  it("retries a wrangler command that failed with a transient platform error", async () => {
    const root = repository();
    const { run, calls } = fakeRunner(root);
    let failures = 1;
    const flaky: CommandRunner = async (command, args, options) => {
      if (args[2] === "versions" && args[3] === "upload" && failures > 0) {
        failures -= 1;
        throw new Error("✘ [ERROR] listing containers failed: 503 Service Unavailable");
      }
      return run(command, args, options);
    };
    const lines: string[] = [];
    const driver = Object.assign(workers(root, flaky), {
      retryDelaysMs: [0, 0],
      log: (line: string) => lines.push(line),
    });

    await expect(driver.apply(WEB, SHA)).resolves.toMatchObject({ target: "production/web" });
    expect(lines).toContain(
      "runway: retry 1 of 2 of wrangler versions upload in 0s: listing containers failed",
    );
    expect(calls.filter((call) => call.includes("versions upload"))).toHaveLength(2);
  });

  /** Any other failure is not retried: the platform's own message surfaces at once. */
  it("does not retry a failure that is not transient", async () => {
    const root = repository();
    const { run } = fakeRunner(root, { deploy: "throw" });
    const lines: string[] = [];
    const driver = Object.assign(workers(root, run), {
      retryDelaysMs: [0, 0],
      log: (line: string) => lines.push(line),
    });

    await expect(driver.apply(WEB, SHA)).rejects.toThrow("deploy failed");
    expect(lines.some((line) => line.includes("retry"))).toBe(false);
  });
});

/** Shared facts with no database and no Durable Object, so the gateway's own steps stand out. */
const gatewayFactsOf = (member: string) => ({
  ...(JSON.parse(
    readFileSync(
      new URL(
        "../../../core/constants/__tests__/fixtures/worker-build-facts.fixture.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as Record<string, unknown>),
  member,
  durableObjects: [],
  database: undefined,
  queues: [],
  crons: [],
  buckets: [],
  kv: [],
  secrets: [],
});

/** The provider over a temporary repository, with gen's exporters faked. */
function gatewayDriver() {
  const root = mkdtempSync(join(tmpdir(), "runway-gateway-"));
  mkdirSync(join(root, "services/billing"), { recursive: true });
  mkdirSync(join(root, "services/usage"), { recursive: true });
  const { run, calls, configs } = serviceRunner(root);
  const smoked: string[] = [];
  const plans: unknown[] = [];
  const driver = Object.assign(new CloudflareWorkersProviderDriver(), {
    root,
    run,
    env: { STACKRA_DIRECT_DATABASE_URL: "postgres://unused" },
    fetch: async (url: string) => {
      smoked.push(url);
      return answer(200, VERSION, url);
    },
    resolveHost: async () => ({ found: true }),
    smokeAttempts: 1,
    smokeIntervalMs: 0,
    log: () => undefined,
    exportWorker: async (_root: string, path: string) =>
      gatewayFactsOf(path.split("/").at(-1) ?? "") as never,
    exportGateway: async (at: string, plan: unknown) => {
      plans.push(plan);
      mkdirSync(join(at, ".stackra/gateway"), { recursive: true });
      writeFileSync(join(at, ".stackra/gateway/worker.js"), "export default {};\n");
    },
  });
  return { root, driver, calls, configs, smoked, plans };
}

describe("CloudflareWorkersProviderDriver (the product's API gateway, STA-3827)", () => {
  const TARGET: DeployTarget = {
    id: "staging/services",
    environment: "staging",
    kind: "services",
    destination: "cloudflare-workers",
    settings: {
      compatibilityDate: "2026-10-06",
      gateway: {
        name: "acme-gateway-{environment}",
        environments: { staging: { customDomains: ["api.acme.example.com"] } },
      },
      members: {
        billing: { path: "services/billing", service: { name: "acme-{member}-{environment}" } },
        usage: { path: "services/usage", service: {} },
      },
    },
    scope: {},
  };

  it("plans the gateway as a Worker of the services kind, named and configured by Runway", () => {
    const steps = gatewayDriver()
      .driver.plan(TARGET, SHA)
      .filter((step) => step.args.includes("--name") || step.args.includes("--config"))
      .map((step) => step.args.join(" "))
      .filter((line) => line.includes("gateway"));
    expect(steps).toEqual([
      `exec wrangler versions upload --config ../../.stackra/gateway/wrangler.deploy.json --message ${SHA}`,
      `exec wrangler versions deploy $SERVING@100 $VERSION@0 --message ${SHA} (0% smoke) --yes --name acme-gateway-staging`,
      `exec wrangler versions deploy $VERSION@100 --message ${SHA} --yes --name acme-gateway-staging`,
    ]);
  });

  it("ships the gateway first, binds every service, and smokes each service through it", async () => {
    const { root, driver, calls, configs, smoked, plans } = gatewayDriver();
    const record = await driver.apply(TARGET, SHA);
    expect(record.reference).toBe(`gateway=${VERSION},billing=${VERSION},usage=${VERSION}`);
    // gen wrote the module from every routed service's routes.
    expect(plans).toEqual([
      expect.objectContaining({
        services: [
          expect.objectContaining({ member: "billing", mount: "/billing", binding: "SVC_BILLING" }),
          expect.objectContaining({ member: "usage", mount: "/usage", binding: "SVC_USAGE" }),
        ],
      }),
    ]);
    const [gateway, billing] = configs;
    expect(gateway).toMatchObject({
      name: "acme-gateway-staging",
      main: "worker.js",
      services: [
        { binding: "SVC_BILLING", service: "acme-billing-staging" },
        { binding: "SVC_USAGE", service: "usage-staging" },
      ],
      version_metadata: { binding: "CF_VERSION_METADATA" },
      routes: [{ pattern: "api.acme.example.com", custom_domain: true }],
    });
    // The services keep no public hostname.
    expect(billing).toMatchObject({
      name: "acme-billing-staging",
      workers_dev: false,
      preview_urls: false,
    });
    expect(billing).not.toHaveProperty("routes");
    expect(new Set(smoked)).toEqual(
      new Set([
        "https://api.acme.example.com/healthz",
        "https://api.acme.example.com/billing/healthz",
        "https://api.acme.example.com/billing/readyz",
        "https://api.acme.example.com/usage/healthz",
        "https://api.acme.example.com/usage/readyz",
      ]),
    );
    // The gateway's wrangler commands run in the first service's folder and name the gateway.
    expect(calls.some((call) => call.endsWith("--yes --name acme-gateway-staging"))).toBe(true);
    // The rendered config is gone after the upload.
    expect(existsSync(join(root, ".stackra/gateway/wrangler.deploy.json"))).toBe(false);
  });

  it("refuses a private service with no gateway host to smoke it through, before anything ships", async () => {
    const { driver, calls } = gatewayDriver();
    const bare = {
      ...TARGET,
      settings: { ...TARGET.settings, gateway: { name: "acme-gateway-{environment}" } },
    };
    const refused = await driver.apply(bare, SHA).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(RunwayInvalidError);
    expect((refused as Error).message).toContain("gateway.environments.<env>.customDomains");
    expect(
      calls.filter(
        (call) => !call.includes("git rev-parse") && !call.includes("deployments status"),
      ),
    ).toEqual([]);
  });

  it("rolls back a record from before the gateway without touching the gateway", async () => {
    const { driver, calls } = gatewayDriver();
    await driver.rollback(TARGET, {
      target: TARGET.id,
      sha: OLD,
      reference: `billing=${BEFORE},usage=${BEFORE}`,
    });
    expect(calls.filter((call) => call.includes("rollback"))).toEqual([
      `<root>/services/billing$ pnpm exec wrangler rollback ${BEFORE} --message ${OLD} --name acme-billing-staging`,
      `<root>/services/usage$ pnpm exec wrangler rollback ${BEFORE} --message ${OLD} --name usage-staging`,
    ]);
  });
});
