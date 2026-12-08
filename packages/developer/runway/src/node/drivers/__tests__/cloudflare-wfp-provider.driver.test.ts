/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareWfpProviderDriver` with fakes only (a command runner that plays gen and wrangler,
 *          the memory `WorkersForPlatforms` driver, a fake verify fetch): the plan (one export per service, the bundle in
 *          the host, the API calls, unset ids shown as `$NAME`); apply from the checked-out commit only, which writes the
 *          bundle entry, the facts and an id-free build config under the host, bundles with `wrangler --dry-run`,
 *          uploads the modules with the bindings, the secrets as `secret_text` and the five tags plus the settings'
 *          own, and never prints a secret; a repeat apply of the same bundle uploads nothing and only rewrites the
 *          secrets and tags; a live script of another tenant or app under the same rendered name is neither replaced
 *          nor removed; an unset secret or id refuses before anything is built; a dry run uploads nothing; the
 *          migrations run per service over the direct URL when `migrate` is on; `bundle` builds with no account and
 *          calls no API; verify, current, rollback and remove.
 * Boundary: test only; writes a throwaway repository under the system temp folder, removed after each test. No
 *           Cloudflare account, token or network is used (ADR 0352 decision 6).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); ADR 0352; ADR 0173.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { HealthStatus } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { DeployTarget } from "#core/types/deploy-target.type";
import { CloudflareWfpProviderDriver } from "#node/drivers/cloudflare-wfp-provider.driver";
import { MemoryWorkersForPlatformsDriver } from "#node/drivers/memory-workers-for-platforms.driver";

import {
  BILLING_FACTS,
  ORDERS_FACTS,
  WFP_ENV,
  WFP_INPUT,
} from "#core/functions/__tests__/fixtures/worker-bundle.fixture";

/** The release commit. */
const SHA = "a".repeat(40);

/** The production services target of the destination. */
function targetOf(settings: Record<string, unknown> = WFP_INPUT): DeployTarget {
  return {
    id: "production/services",
    environment: "production",
    kind: "services",
    destination: "cloudflare-wfp",
    settings,
    scope: {},
  } as unknown as DeployTarget;
}

/** The fixture environment without `name`. */
function without(name: string): Readonly<Record<string, string>> {
  return Object.fromEntries(Object.entries(WFP_ENV).filter(([key]) => key !== name));
}

let root: string;
let commands: string[];
let lines: string[];
let api: MemoryWorkersForPlatformsDriver;
let head: string;

/** A provider over the throwaway repository with every fake wired. */
function provider(env: Readonly<Record<string, string>> = WFP_ENV): CloudflareWfpProviderDriver {
  return Object.assign(new CloudflareWfpProviderDriver(), {
    root,
    env,
    api: () => api,
    log: (line: string) => lines.push(line),
    exportWorker: (_root: string, member: string) =>
      Promise.resolve(member.endsWith("orders") ? ORDERS_FACTS : BILLING_FACTS),
    run: (
      command: string,
      args: readonly string[],
      options: { readonly cwd?: string | undefined },
    ) => {
      commands.push([command, ...args].join(" "));
      if (command === "git") return Promise.resolve(`${head}\n`);
      if (args.includes("wrangler")) {
        // wrangler's dry run: the bundled modules, a source map and a readme in the output folder
        const out = join(options.cwd ?? root, ".stackra", "bundle", "dist");
        mkdirSync(out, { recursive: true });
        writeFileSync(join(out, "worker.js"), "export default {};");
        writeFileSync(join(out, "chunk-1.js"), "export const a = 1;");
        writeFileSync(join(out, "worker.js.map"), "{}");
        writeFileSync(join(out, "README.md"), "built");
      }
      return Promise.resolve("");
    },
  });
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-wfp-"));
  mkdirSync(join(root, "services", "orders"), { recursive: true });
  mkdirSync(join(root, "services", "billing"), { recursive: true });
  commands = [];
  lines = [];
  api = new MemoryWorkersForPlatformsDriver();
  head = SHA;
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("CloudflareWfpProviderDriver: plan", () => {
  it("exports every service, bundles in the host and names the API calls; unset ids stay $NAME", () => {
    const steps = provider().plan(targetOf(), SHA);
    expect(steps.map((step) => [step.command, ...step.args].join(" "))).toEqual([
      "pnpm exec stackra gen",
      "pnpm exec stackra gen",
      "pnpm exec wrangler deploy --dry-run --outdir .stackra/bundle/dist --config .stackra/bundle/wrangler.build.json",
      "cloudflare-api GET /accounts/$CLOUDFLARE_ACCOUNT_ID/workers/dispatch/namespaces/agentic-apps/scripts/acme-shop-42-production",
      `cloudflare-api PUT /accounts/$CLOUDFLARE_ACCOUNT_ID/workers/dispatch/namespaces/agentic-apps/scripts/acme-shop-42-production --tag sha-${SHA}`,
    ]);
    expect(steps.map((step) => step.cwd)).toEqual([
      "services/billing",
      "services/orders",
      "services/billing",
      undefined,
      undefined,
    ]);
    expect(provider({}).plan(targetOf(), SHA)[3]?.args[1]).toContain(
      "$STACKRA_TENANT_ID-$STACKRA_APP_ID-production",
    );
  });
});

describe("CloudflareWfpProviderDriver: apply", () => {
  it("bundles the services and uploads one user Worker with its bindings, secrets and tags", async () => {
    const record = await provider().apply(targetOf(), SHA);

    expect(record).toEqual({
      target: "production/services",
      sha: SHA,
      reference: "agentic-apps/acme-shop-42-production",
    });
    expect(api.uploads).toBe(1);
    const stored = api.scripts.get("agentic-apps/acme-shop-42-production");
    expect(stored?.upload.metadata.main_module).toBe("worker.js");
    expect(stored?.upload.modules.map((module) => module.name)).toEqual([
      "chunk-1.js",
      "worker.js",
    ]);
    expect(stored?.secrets).toEqual(
      new Set([
        "APP_SERVICES_TOKEN",
        "BILLING_WEBHOOK_KEY",
        "ORDERS_SIGNING_KEY",
        "STACKRA_TICK_KEY",
      ]),
    );
    const tags = stored?.tags ?? [];
    expect(tags.slice(0, 4)).toEqual([
      "tenant-acme",
      "app-shop-42",
      "env-production",
      `sha-${SHA}`,
    ]);
    expect(tags[4]).toMatch(/^bundle-[0-9a-f]{16}$/);
    expect(tags[5]).toBe("plan-free");

    // The bundle is written under the host: the entry composes both services, the build config holds no id.
    const bundle = join(root, "services", "billing", ".stackra", "bundle");
    const entry = readFileSync(join(bundle, "worker.ts"), "utf8");
    expect(entry).toContain("createWorkerBundle");
    // The specifier is built, so the repository's import check does not read this assertion as an import.
    expect(entry).toContain(
      `import service1 from "${"../".repeat(3)}orders/.stackra/entry/worker";`,
    );
    expect(entry).toContain('tick: {"route":"/-/tick","secret":"STACKRA_TICK_KEY"}');
    const config = readFileSync(join(bundle, "wrangler.build.json"), "utf8");
    expect(JSON.parse(config)).toEqual({
      name: "acme-shop-42-production",
      main: "./worker.ts",
      compatibility_date: "2026-12-01",
      compatibility_flags: ["nodejs_compat"],
    });
    expect(existsSync(join(bundle, "stackra-bundle.json"))).toBe(true);
    // No secret value reaches a line, a command or a file Runway wrote.
    const written = [...lines, ...commands, entry, config].join("\n");
    for (const value of ["fake-token-value", "fake-app-token", "fake-orders-key", "fake-tick-key"])
      expect(written).not.toContain(value);
  });

  it("uploads nothing when the same bundle is live, and rewrites only the secrets and tags", async () => {
    await provider().apply(targetOf(), SHA);
    api.calls.length = 0;
    head = "b".repeat(40);

    await provider().apply(targetOf(), head);

    expect(api.uploads).toBe(1);
    expect(api.calls.filter((call) => call.startsWith("secret "))).toHaveLength(4);
    expect(api.scripts.get("agentic-apps/acme-shop-42-production")?.tags).toContain(`sha-${head}`);
    expect(lines.some((line) => line.includes("upload skipped"))).toBe(true);
  });

  it("refuses to replace another tenant's script that renders the same name, before anything is built", async () => {
    // Tenant `acme-shop` with app `42` renders `acme-shop-42-production`, the name of tenant `acme`'s app `shop-42`.
    await provider({ ...WFP_ENV, STACKRA_TENANT_ID: "acme-shop", STACKRA_APP_ID: "42" }).apply(
      targetOf(),
      SHA,
    );
    commands.length = 0;

    await expect(provider().apply(targetOf(), SHA)).rejects.toThrow(
      /belongs to app 42, not shop-42/,
    );
    expect(commands.some((command) => command.includes("wrangler"))).toBe(false);
    expect(api.uploads).toBe(1);
    expect(api.scripts.get("agentic-apps/acme-shop-42-production")?.tags).toContain(
      "tenant-acme-shop",
    );
  });

  it("refuses another checkout, an unset secret and an unset id before anything is built or uploaded", async () => {
    head = "c".repeat(40);
    await expect(provider().apply(targetOf(), SHA)).rejects.toThrow(`check out ${SHA}`);
    head = SHA;

    await expect(provider(without("TANEL_APP_TOKEN")).apply(targetOf(), SHA)).rejects.toThrow(
      /TANEL_APP_TOKEN/,
    );
    await expect(provider(without("SHOP_HYPERDRIVE_ID")).apply(targetOf(), SHA)).rejects.toThrow(
      RunwayInvalidError,
    );
    expect(commands.some((command) => command.includes("wrangler"))).toBe(false);
    expect(api.uploads).toBe(0);
  });

  it("uploads nothing in a dry run", async () => {
    const dry = Object.assign(provider(), { dryRun: true });
    const record = await dry.apply(targetOf(), SHA);
    expect(record.reference).toBe("agentic-apps/acme-shop-42-production (dry run)");
    expect(api.uploads).toBe(0);
    const line = lines.find((text) => text.includes("dry run: would upload")) ?? "";
    // The plan of record names the namespace, the script, every binding, the secret names and the tags.
    expect(line).toContain("agentic-apps/acme-shop-42-production");
    expect(line).toContain("HYPERDRIVE (hyperdrive)");
    expect(line).toContain("LEGACY (d1)");
    expect(line).toContain("APP_SERVICES_URL (plain_text)");
    expect(line).toContain(
      "secrets APP_SERVICES_TOKEN, BILLING_WEBHOOK_KEY, ORDERS_SIGNING_KEY, STACKRA_TICK_KEY",
    );
    expect(line).toContain("tenant-acme, app-shop-42");
    expect(line).not.toContain("fake-");
  });

  it("runs each service's migrations over the direct URL when migrate is on, and refuses without it", async () => {
    const settings = { ...WFP_INPUT, migrate: true };
    await expect(provider().apply(targetOf(settings), SHA)).rejects.toThrow(
      /STACKRA_DIRECT_DATABASE_URL/,
    );
    const env = { ...WFP_ENV, STACKRA_DIRECT_DATABASE_URL: "postgres://fake-direct" };
    await provider(env).apply(targetOf(settings), SHA);
    expect(commands.filter((command) => command.includes("db migrate"))).toHaveLength(2);
    expect(lines.join("\n")).not.toContain("postgres://fake-direct");
  });
});

describe("CloudflareWfpProviderDriver: bundle", () => {
  it("builds the one-Worker bundle with no account, token or secret, and calls no Cloudflare API", async () => {
    const wfp = Object.assign(provider({}), {
      api: () => {
        throw new Error("bundle must not reach Cloudflare");
      },
    });
    const summary = await wfp.bundle(targetOf());

    expect(summary).toEqual({
      folder: "services/billing/.stackra/bundle",
      script: "$STACKRA_TENANT_ID-$STACKRA_APP_ID-production",
      main: "worker.js",
      modules: ["chunk-1.js", "worker.js"],
      members: ["billing", "orders"],
      secrets: [
        "APP_SERVICES_TOKEN",
        "BILLING_WEBHOOK_KEY",
        "ORDERS_SIGNING_KEY",
        "STACKRA_TICK_KEY",
      ],
    });
    const bundle = join(root, "services", "billing", ".stackra", "bundle");
    // An unset id never reaches the build config: the build is named after the host service.
    expect(JSON.parse(readFileSync(join(bundle, "wrangler.build.json"), "utf8")).name).toBe(
      "billing-production",
    );
    expect(JSON.parse(readFileSync(join(bundle, "stackra-bundle.json"), "utf8")).member).toBe(
      "billing",
    );
    expect(commands.filter((command) => command.includes("wrangler"))).toHaveLength(1);
    expect(api.calls).toEqual([]);
  });

  it("names the bundle after the app id when the job's environment holds it", async () => {
    const summary = await provider().bundle(targetOf());
    expect(summary.script).toBe("acme-shop-42-production");
    const facts = join(root, "services", "billing", ".stackra", "bundle", "stackra-bundle.json");
    expect(JSON.parse(readFileSync(facts, "utf8")).member).toBe("shop-42");
  });
});

describe("CloudflareWfpProviderDriver: verify, current, rollback and remove", () => {
  it("verifies the commit tag and the verify URL, and reads the commit back", async () => {
    const wfp = provider();
    expect(await wfp.current(targetOf())).toBeNull();
    expect((await wfp.verify(targetOf(), { target: "t", sha: SHA, reference: "r" })).status).toBe(
      HealthStatus.Down,
    );

    await wfp.apply(targetOf(), SHA);
    expect(await wfp.current(targetOf())).toBe(SHA);
    expect((await wfp.verify(targetOf(), { target: "t", sha: SHA, reference: "r" })).status).toBe(
      HealthStatus.Up,
    );
    expect(
      (await wfp.verify(targetOf(), { target: "t", sha: "d".repeat(40), reference: "r" })).detail,
    ).toContain("does not carry");

    const urls: string[] = [];
    const checked = Object.assign(provider(), {
      fetch: (url: string) => {
        urls.push(url);
        return Promise.resolve({
          ok: false,
          status: 503,
          headers: { get: () => null },
          text: () => Promise.resolve(""),
        });
      },
    });
    const settings = {
      ...WFP_INPUT,
      verify: { url: "https://{app}.apps.example/{environment}/readyz" },
    };
    const report = await checked.verify(targetOf(settings), {
      target: "t",
      sha: SHA,
      reference: "r",
    });
    expect(report.status).toBe(HealthStatus.Down);
    expect(urls).toEqual(["https://shop-42.apps.example/production/readyz"]);
  });

  it("rolls back by re-applying the checked-out earlier commit", async () => {
    await provider().apply(targetOf(), SHA);
    const earlier = "e".repeat(40);
    await expect(
      provider().rollback(targetOf(), { target: "t", sha: earlier, reference: "r" }),
    ).rejects.toThrow(`check out ${earlier}`);
    head = earlier;
    await provider().rollback(targetOf(), { target: "t", sha: earlier, reference: "r" });
    expect(await provider().current(targetOf())).toBe(earlier);
  });

  it("removes the script, answers false when there is none, and only prints in a dry run", async () => {
    await provider().apply(targetOf(), SHA);
    expect(await Object.assign(provider(), { dryRun: true }).remove(targetOf())).toBe(false);
    expect(api.scripts.size).toBe(1);
    expect(await provider().remove(targetOf())).toBe(true);
    expect(await provider().remove(targetOf())).toBe(false);
  });

  it("refuses to remove a script whose tags name another tenant", async () => {
    await provider({ ...WFP_ENV, STACKRA_TENANT_ID: "acme-shop", STACKRA_APP_ID: "42" }).apply(
      targetOf(),
      SHA,
    );
    await expect(provider().remove(targetOf())).rejects.toThrow(RunwayInvalidError);
    expect(api.calls.some((call) => call.startsWith("remove "))).toBe(false);
    expect(api.scripts.size).toBe(1);
  });
});
