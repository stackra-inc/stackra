/**
 * Stackra file contract:
 * Purpose: the `worker` tier test of the `secret` KeyProvider (ADR 0188 amendment of 2026-12-08; ADR 0542 decisions 5
 *          and 10): the fixture Worker (`fixtures/tenant-keys-worker.fixture.ts`) is bundled by wrangler as a deploy
 *          bundles it (`wrangler deploy --dry-run`, `nodejs_compat`) and run on real workerd through Miniflare, with the
 *          root key in a Cloudflare Secrets Store binding and no Cloudflare account. Several Workers are started from
 *          the one bundle, each its own workerd process, so each is another isolate. It proves that on workerd:
 *          - a field sealed under a tenant's data key opens again (the key minted, wrapped and opened with Web Crypto);
 *          - another isolate with the same root key opens it from the store's rows alone;
 *          - a data key rotation keeps the old key opening; a root rotation (`r2` added) keeps every key opening,
 *            `rewrap()` re-wraps them under `r2` once, and an isolate holding `r2` only then opens everything;
 *          - an isolate with no root key binding refuses at boot, naming the secret and never a value;
 *          - a key copied to another tenant never opens there.
 * Boundary: the `worker` tier: runs only under `test:worker` (`vitest.worker.config.ts`), never in the unit tier. Needs
 *           the packages built, this one included (the bundle resolves their `dist`; `turbo.jsonc` makes `test:worker`
 *           depend on this package's own `build`) and `wrangler` (which brings Miniflare and workerd). Needs no
 *           Postgres: the test holds the store's rows and hands them to each request. Writes the build config and the
 *           bundle under `dist/worker-tier/` only. The root keys are random per run and never leave Miniflare's local
 *           store.
 * Runtime: node (vitest, `worker` tier)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (test tiers); ADR 0542 (decisions 5, 10 and 11); ADR 0188
 *                     (amendment of 2026-12-08).
 */
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";
import { startWorkerHarness } from "@stackra/vitest-config/worker";
import type { WorkerHarness } from "@stackra/vitest-config/worker";

const run = promisify(execFile);

/** This package's root, where wrangler runs and resolves the packages the fixture imports. */
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The fixture Worker module. */
const FIXTURE = fileURLToPath(new URL("./fixtures/tenant-keys-worker.fixture.ts", import.meta.url));

/** Where the build config and the bundle go (gitignored `dist`). */
const OUT = join(ROOT, "dist", "worker-tier");

/** The compatibility date the Workers target ships with (the runway presets' base, as in @stackra/app's e2e). */
const COMPATIBILITY_DATE = "2026-10-06";

const TENANT_A = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1";
const TENANT_B = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1";

/** One root key version with 32 random bytes. */
const version = (label: string): string => `${label}:${randomBytes(32).toString("base64url")}`;

/** The rows the shared store holds, as the test keeps them between requests. */
interface Rows {
  keys: unknown[];
  wraps: unknown[];
}

/** The fixture's JSON answer to `path` for `tenant` over `rows`. */
const call = async (
  harness: WorkerHarness,
  path: string,
  tenant: string,
  rows: Rows,
  extra: Record<string, unknown> = {},
): Promise<Record<string, unknown>> => {
  const response = await harness.fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tenant, ...rows, ...extra }),
  });
  const body = await response.text();
  expect(response.status, body).toBe(200);
  return JSON.parse(body) as Record<string, unknown>;
};

/** The rows an answer carries, kept for the next request. */
const rowsOf = (answer: Record<string, unknown>): Rows => ({
  keys: answer["keys"] as unknown[],
  wraps: answer["wraps"] as unknown[],
});

describe("the secret KeyProvider on workerd", () => {
  const r1 = version("r1");
  const r2 = version("r2");
  const started: WorkerHarness[] = [];
  let bundle = "";

  /** A Worker started from the bundle with `root` in its Secrets Store binding (no binding when undefined). */
  const worker = async (root: string | undefined): Promise<WorkerHarness> => {
    const harness = await startWorkerHarness({
      script: bundle,
      from: ROOT,
      compatibilityDate: COMPATIBILITY_DATE,
      compatibilityFlags: ["nodejs_compat"],
      ...(root === undefined
        ? {}
        : {
            secretsStoreSecrets: {
              TENANT_ROOT_KEYS: {
                storeId: "worker-tier",
                secretName: "STACKRA_TENANT_ROOT_KEYS",
                value: root,
              },
            },
          }),
    });
    started.push(harness);
    return harness;
  };

  beforeAll(async () => {
    mkdirSync(OUT, { recursive: true });
    const config = join(OUT, "wrangler.jsonc");
    writeFileSync(
      config,
      JSON.stringify(
        {
          name: "stackra-tenancy-worker-tier",
          main: relative(dirname(config), FIXTURE),
          compatibility_date: COMPATIBILITY_DATE,
          compatibility_flags: ["nodejs_compat"],
          // the fixture imports this package by its name, as a generated Workers wiring does; the bundle takes this
          // package's own build of each entry it imports
          alias: {
            "@stackra/tenancy": join(ROOT, "dist", "index.mjs"),
            "@stackra/tenancy/contracts": join(ROOT, "dist", "contracts.mjs"),
            "@stackra/tenancy/node": join(ROOT, "dist", "node.mjs"),
            "@stackra/tenancy/testing": join(ROOT, "dist", "testing.mjs"),
          },
        },
        undefined,
        2,
      ),
    );
    await run(
      "pnpm",
      ["exec", "wrangler", "deploy", "--dry-run", "--outdir", OUT, "--config", config],
      { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 },
    );
    bundle = join(OUT, "tenant-keys-worker.fixture.js");
  });

  afterAll(async () => {
    await Promise.all(started.map((harness) => harness.dispose()));
  });

  it("seals and opens a field, and another isolate with the same root key opens it from the rows alone", async () => {
    const one = await worker(r1);
    const two = await worker(r1);
    const sealed = await call(
      one,
      "/seal",
      TENANT_A,
      { keys: [], wraps: [] },
      { plain: "on workerd" },
    );
    expect(sealed["refused"]).toBeUndefined();
    const rows = rowsOf(sealed);
    expect(rows.keys).toHaveLength(1);
    expect(JSON.stringify(rows.keys)).toMatch(/"wrapped":"sk1\.r1\./);
    // the key opens from the rows alone, in the isolate that minted it and in another one
    expect(await call(one, "/current", TENANT_A, rows)).toMatchObject({ id: "k1" });
    expect(await call(two, "/current", TENANT_A, rows)).toMatchObject({ id: "k1" });
    expect(await call(one, "/open", TENANT_A, rows, { sealed: sealed["sealed"] })).toEqual({
      plain: "on workerd",
    });
    expect(await call(two, "/open", TENANT_A, rows, { sealed: sealed["sealed"] })).toEqual({
      plain: "on workerd",
    });
    // the same rows under another tenant: the wrapped key is bound to tenant A
    const copied = await call(two, "/key", TENANT_B, rows, { id: "k1" });
    expect(String(copied["refused"])).toContain(
      "does not unwrap under root key r1 for this tenant",
    );
  });

  it("keeps every key opening through a data key rotation, a root rotation and the re-wrap sweep", async () => {
    const one = await worker(r1);
    const first = await call(
      one,
      "/seal",
      TENANT_A,
      { keys: [], wraps: [] },
      { plain: "under k1" },
    );
    const rotated = await call(one, "/rotate", TENANT_A, rowsOf(first));
    expect(rotated["id"]).toBe("k2");
    const second = await call(one, "/seal", TENANT_A, rowsOf(rotated), { plain: "under k2" });
    // r2 joins the secret: a new deploy's isolates hold both versions
    const both = await worker(`${r2},${r1}`);
    const swept = await call(both, "/rewrap", TENANT_A, rowsOf(second));
    expect(swept["rewrapped"]).toBe(2);
    expect(await call(both, "/rewrap", TENANT_A, rowsOf(swept))).toMatchObject({ rewrapped: 0 });
    // r1 leaves the secret: an isolate holding r2 only opens both fields from their r2 wrappings
    const only = await worker(r2);
    const rows = rowsOf(swept);
    expect(await call(only, "/open", TENANT_A, rows, { sealed: first["sealed"] })).toEqual({
      plain: "under k1",
    });
    expect(await call(only, "/open", TENANT_A, rows, { sealed: second["sealed"] })).toEqual({
      plain: "under k2",
    });
    // without the sweep's rows, r2 alone cannot open a key r1 wrapped, and says which version is missing
    const unswept = await call(only, "/key", TENANT_A, rowsOf(second), { id: "k1" });
    expect(unswept["refused"]).toBe(
      "Data key k1 is wrapped only by r1, which the tenant root key secret STACKRA_TENANT_ROOT_KEYS does not hold",
    );
  });

  it("refuses at boot when the root key binding is missing, naming the secret and never a value", async () => {
    const unbound = await worker(undefined);
    const answer = await call(unbound, "/boot", TENANT_A, { keys: [], wraps: [] });
    expect(String(answer["refused"])).toMatch(
      /^The tenant root key secret STACKRA_TENANT_ROOT_KEYS is not set: the secret KeyProvider driver has no root key/,
    );
    expect(String(answer["refused"])).not.toContain(r1.slice(3));
    // a bound root key boots
    expect(await call(await worker(r1), "/boot", TENANT_A, { keys: [], wraps: [] })).toMatchObject({
      ok: true,
    });
  });
});
