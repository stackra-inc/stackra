/**
 * Stackra file contract:
 * Purpose: the `worker` tier test of identity's two Workers-ready `./node` drivers (ADR 0542 decisions 5 and 10): the
 *          fixture Worker (`fixtures/identity-worker.fixture.ts`) is bundled by wrangler as a deploy bundles it
 *          (`wrangler deploy --dry-run`, `nodejs_compat`) and run on real workerd through Miniflare, with no Cloudflare
 *          account. It proves that the `./node` entry bundles and loads on workerd, and that on workerd:
 *          - `IdentityStepUpCheckDriver` passes a fresh call at the declared level and refuses a missing, weaker or
 *            stale assurance with `step_up_required`;
 *          - `ServiceApiKeyStoreDriver`, under the real `ApiKeyVerifierService`, verifies a minted key (Web Crypto's
 *            SHA-256 on workerd), keeps the record for the cache window, refuses a revoked key at once after
 *            `evictPrincipal` and, without it, at the window's end.
 * Boundary: the `worker` tier: runs only under `test:worker` (`vitest.worker.config.ts`), never in the unit tier. Needs
 *           the packages built, this one included (the bundle resolves their `dist`; `turbo.jsonc` makes `test:worker`
 *           depend on this package's own `build`) and `wrangler` (which brings Miniflare and workerd). Needs no
 *           Postgres. Writes the build config and the bundle under `dist/worker-tier/` only.
 * Runtime: node (vitest, `worker` tier)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (test tiers); ADR 0542 (decisions 5, 10 and 11); ADR 0406;
 *                     ADR 0278 (amendments of 2026-11-09).
 */
import { execFile } from "node:child_process";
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
const FIXTURE = fileURLToPath(new URL("./fixtures/identity-worker.fixture.ts", import.meta.url));

/** Where the build config and the bundle go (gitignored `dist`). */
const OUT = join(ROOT, "dist", "worker-tier");

/** The compatibility date the Workers target ships with (the runway presets' base, as in @stackra/app's e2e). */
const COMPATIBILITY_DATE = "2026-10-06";

/** The default `IdentityConfig.apiKeyCacheSeconds` the fixture builds its config with. */
const CACHE_SECONDS = 30;

/** A JSON POST of `body`. */
const post = (body: unknown = {}): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

describe("identity's Workers-ready drivers on workerd", () => {
  let worker: WorkerHarness;

  /** The fixture's JSON answer to `path`. */
  const call = async (path: string, init?: RequestInit): Promise<unknown> => {
    const response = await worker.fetch(path, init);
    expect(response.status).toBe(200);
    return response.json();
  };

  beforeAll(async () => {
    mkdirSync(OUT, { recursive: true });
    const config = join(OUT, "wrangler.jsonc");
    writeFileSync(
      config,
      JSON.stringify(
        {
          name: "stackra-identity-worker-tier",
          main: relative(dirname(config), FIXTURE),
          compatibility_date: COMPATIBILITY_DATE,
          compatibility_flags: ["nodejs_compat"],
          // the fixture imports this package by its name, as a generated Workers wiring does; the bundle takes this
          // package's own build of each entry it imports
          alias: {
            "@stackra/identity": join(ROOT, "dist", "index.mjs"),
            "@stackra/identity/contracts": join(ROOT, "dist", "contracts.mjs"),
            "@stackra/identity/node": join(ROOT, "dist", "node.mjs"),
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
    worker = await startWorkerHarness({
      script: join(OUT, "identity-worker.fixture.js"),
      from: ROOT,
      compatibilityDate: COMPATIBILITY_DATE,
      compatibilityFlags: ["nodejs_compat"],
    });
  });

  afterAll(async () => {
    await worker?.dispose();
  });

  it("passes a fresh step-up and refuses a missing, weaker or stale one", async () => {
    expect(await call("/step-up", post({ level: "aal2", ageMinutes: 1 }))).toEqual({
      passed: true,
    });
    expect(await call("/step-up", post({ level: "aal3", ageMinutes: 1 }))).toEqual({
      passed: true,
    });
    for (const body of [
      { level: "aal2", ageMinutes: null },
      { level: "aal1", ageMinutes: 1 },
      { level: "aal2", ageMinutes: 24 * 60 },
    ])
      // oxlint-disable-next-line no-await-in-loop -- one request after the other, against one isolate
      expect(await call("/step-up", post(body))).toEqual({ refused: "step_up_required" });
  });

  it("verifies a key through identity, keeps it for the window and refuses it after a revoke", async () => {
    const { key } = (await call("/keys/mint", post())) as { key: string };
    const principal = { principal: "prn_01J9Z3K4M5N6P7Q8R9S0T1V2W3", mode: "test" };
    expect(await call("/keys/verify", post({ key }))).toEqual(principal);
    // the second verification within the window is answered from the driver's cache
    expect(await call("/keys/verify", post({ key }))).toEqual(principal);
    expect(await call("/keys/lookups")).toEqual({ lookups: 1 });
    // identity revokes it and the revoke event reaches this service: refused at once
    await call("/keys/revoke", post({ evict: true }));
    expect(await call("/keys/verify", post({ key }))).toEqual({ refused: "api_key_rejected" });
  });

  it("refuses a revoked key whose event never arrived once the cache window ends", async () => {
    const { key } = (await call("/keys/mint", post())) as { key: string };
    expect(await call("/keys/verify", post({ key }))).toMatchObject({ mode: "test" });
    await call("/keys/revoke", post({ evict: false }));
    // still cached: the worst case ADR 0278 bounds by the window
    expect(await call("/keys/verify", post({ key }))).toMatchObject({ mode: "test" });
    await call("/clock", post({ seconds: CACHE_SECONDS + 1 }));
    expect(await call("/keys/verify", post({ key }))).toEqual({ refused: "api_key_rejected" });
  });
});
