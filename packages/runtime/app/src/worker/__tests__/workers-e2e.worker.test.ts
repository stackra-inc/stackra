/**
 * Stackra file contract:
 * Purpose: the end-to-end proof of the Workers target (ADR 0542 decision 11), on real workerd through Miniflare with
 *          no Cloudflare account: the fixture service (`fixtures/e2e-worker.fixture.ts`) is bundled by wrangler exactly
 *          as a deploy bundles it (`wrangler deploy --dry-run`, `nodejs_compat`) and started with Hyperdrive pointed at
 *          the test Postgres as the NOBYPASSRLS service role (through pgbouncer in transaction mode when the job runs
 *          one), a Cloudflare Queue produced and consumed, the `LockObject` and `CacheObject` Durable Objects and an R2
 *          bucket. It checks, in order: the version route and the probes; the service guard refusing a request with no
 *          tenant; a tenant's note written and read back through the router, the Hyperdrive driver and row-level
 *          security (through MikroORM, on the entity functions compiled in Node for the fixture's entities, because
 *          workerd refuses `new Function`), another tenant reading none of it, and a read with no scope reading
 *          nothing (fail closed); a message published to the queue, delivered to the queue handler and stored in its
 *          tenant's scope only; a Cron Trigger dispatched by the scheduler's `dispatchScheduled` recording its
 *          scheduled time; a lock taken, refused to a second owner and fenced; a cache entry put, read and forgotten;
 *          a file written, listed, read and deleted.
 * Boundary: the `worker` tier: runs only under `test:worker` (`vitest.worker.config.ts`), never in the unit tier. Needs
 *           the packages built, this one included (the bundle resolves their `dist`; this package's `turbo.jsonc` makes
 *           `test:worker` depend on its own `build`), `wrangler` (which brings Miniflare and workerd) and a
 *           Postgres (`STACKRA_WORKER_TEST_DATABASE_URL`, or `TESTBED_POSTGRES_HOST`); it skips with that reason when no
 *           Postgres is configured. Applies `fixtures/e2e-schema.sql` with `psql` over the direct URL. Writes the bundle,
 *           its build config and the compiled entity functions under `dist/worker-e2e/` only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (test tiers); ADR 0542 (decisions 1 to 5, 10 and 11);
 *                     `.agents/rules/tenancy.md` (the isolation test: tenant B never reads tenant A).
 */
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { compileOrmFunctions } from "@stackra/database/node";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";
import { startWorkerHarness, workerTestDatabase } from "@stackra/vitest-config/worker";
import type { WorkerHarness } from "@stackra/vitest-config/worker";

import { E2E_ENTITIES } from "./fixtures/e2e-entities.fixture";

const run = promisify(execFile);

/** This package's root, where wrangler runs and resolves the packages the fixture imports. */
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The fixture Worker module and its schema. */
const FIXTURE = fileURLToPath(new URL("./fixtures/e2e-worker.fixture.ts", import.meta.url));
const SCHEMA = fileURLToPath(new URL("./fixtures/e2e-schema.sql", import.meta.url));

/** Where the build config and the bundle go (gitignored `dist`). */
const OUT = join(ROOT, "dist", "worker-e2e");

/** The compatibility date the Workers target ships with (the runway presets' base). */
const COMPATIBILITY_DATE = "2026-10-06";

/** The queue the fixture's producer binding sends to and its handler consumes. */
const QUEUE = "e2e-events";

/** The test Postgres, when one is configured. */
const database = workerTestDatabase();

/** `url` connecting as `user` instead, for the NOBYPASSRLS service role when the job runs no pool. */
function asUser(url: string, user: string): string {
  const parsed = new URL(url);
  parsed.username = user;
  parsed.password = "";
  return parsed.href;
}

/** A request header set naming the scope `scopeKey`. */
const as = (scopeKey: string, init: RequestInit = {}): RequestInit => ({
  ...init,
  headers: { "content-type": "application/json", "x-e2e-scope": scopeKey, ...init.headers },
});

/** A JSON POST of `body` for the scope `scopeKey`. */
const post = (scopeKey: string, body: unknown): RequestInit =>
  as(scopeKey, { method: "POST", body: JSON.stringify(body) });

/** Polls `read` until `done` holds of its answer, or fails after `ms`. */
async function eventually<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  ms = 30_000,
): Promise<T> {
  const until = Date.now() + ms;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- polling: each read after the one before
    const value = await read();
    if (done(value) || Date.now() > until) return value;
    // oxlint-disable-next-line no-await-in-loop -- see above
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 250);
    });
  }
}

describe.skipIf(database === undefined)("the Workers target end to end on workerd", () => {
  let worker: WorkerHarness;

  beforeAll(async () => {
    if (database === undefined) return;
    await run("psql", [database.direct, "-v", "ON_ERROR_STOP=1", "-q", "-f", SCHEMA]);
    mkdirSync(OUT, { recursive: true });
    // workerd refuses `new Function`, so MikroORM's entity functions are generated here, in Node, for exactly the
    // fixture's entities, and bundled as the module the fixture imports (as a Workers build bundles its own)
    const ormFunctions = join(OUT, "orm-functions.mjs");
    writeFileSync(ormFunctions, compileOrmFunctions(E2E_ENTITIES).source);
    const config = join(OUT, "wrangler.jsonc");
    writeFileSync(
      config,
      JSON.stringify(
        {
          name: "stackra-workers-e2e",
          main: relative(dirname(config), FIXTURE),
          compatibility_date: COMPATIBILITY_DATE,
          compatibility_flags: ["nodejs_compat"],
          // the fixture imports this package by its name, as a service does; the bundle takes this package's own build,
          // and the pre-compiled entity functions written above
          alias: {
            "@stackra/app/worker": join(ROOT, "dist", "worker.mjs"),
            "stackra-e2e-orm-functions": ormFunctions,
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
      script: join(OUT, "e2e-worker.fixture.js"),
      from: ROOT,
      compatibilityDate: COMPATIBILITY_DATE,
      compatibilityFlags: ["nodejs_compat"],
      bindings: {
        STACKRA_ENVIRONMENT: "test",
        // a local tool declares the test machine; a deployed Worker never carries this (Runway refuses it)
        STACKRA_WORKER_PLATFORM: "test",
        CF_VERSION_METADATA: { id: "e2e-version", tag: "", timestamp: new Date().toISOString() },
      },
      hyperdrives: {
        HYPERDRIVE: database.transactionPool
          ? database.pooled
          : asUser(database.direct, "stackra_app"),
      },
      queueProducers: { QUEUE_E2E_EVENTS: QUEUE },
      queueConsumers: { [QUEUE]: { maxBatchSize: 1, maxBatchTimeout: 0 } },
      durableObjects: { LOCKS: "LockObject", CACHE_OBJECTS: "CacheObject" },
      r2Buckets: ["FILES"],
    });
  });

  afterAll(async () => {
    await worker?.dispose();
  });

  it("answers the version route and the probes, with the version header", async () => {
    const version = await worker.fetch("/-/version");
    expect(await version.json()).toEqual({ version: "e2e-version" });
    const live = await worker.fetch("/healthz");
    expect(live.status).toBe(200);
    expect(live.headers.get("x-stackra-version")).toBe("e2e-version");
    expect((await worker.fetch("/readyz")).status).toBe(200);
  });

  it("refuses a request the service guard does not let through", async () => {
    const refused = await worker.fetch("/notes");
    expect(refused.status).toBe(401);
    expect(refused.headers.get("x-stackra-version")).toBe("e2e-version");
  });

  it("keeps each tenant's rows to itself through Hyperdrive and row-level security", async () => {
    expect((await worker.fetch("/notes", post("alpha", { body: "alpha's note" }))).status).toBe(
      200,
    );
    const alpha = await worker.fetch("/notes", as("alpha"));
    expect(await alpha.json()).toEqual({ notes: ["alpha's note"] });
    // tenant B reads none of tenant A's rows
    const beta = await worker.fetch("/notes", as("beta"));
    expect(await beta.json()).toEqual({ notes: [] });
    // and a read with no scope reads nothing at all: fail closed
    const unscoped = await worker.fetch("/notes/unscoped", as("alpha"));
    expect(await unscoped.json()).toEqual({ count: 0 });
  });

  it("delivers a published message to the queue handler, in its tenant's scope only", async () => {
    expect(
      (await worker.fetch("/events", post("alpha", { text: "queued for alpha" }))).status,
    ).toBe(200);
    const inbox = await eventually(
      async () => (await (await worker.fetch("/inbox", as("alpha"))).json()) as { inbox: string[] },
      (answer) => answer.inbox.length > 0,
    );
    expect(inbox).toEqual({ inbox: ["queued for alpha"] });
    expect(await (await worker.fetch("/inbox", as("beta"))).json()).toEqual({ inbox: [] });
  });

  it("dispatches a Cron Trigger through the scheduler at its scheduled time", async () => {
    const at = new Date("2026-12-06T10:05:00.000Z");
    const outcome = await worker.scheduled("*/5 * * * *", at);
    expect(outcome.outcome).toBe("ok");
    const ticks = await worker.fetch("/ticks", as("alpha"));
    expect(await ticks.json()).toEqual({
      ticks: [{ cron: "*/5 * * * *", at: "2026-12-06T10:05:00Z" }],
    });
  });

  it("takes, contends and fences a lock in the LockObject Durable Object", async () => {
    const locks = await worker.fetch("/locks", post("alpha", { key: "invoice-7" }));
    expect(await locks.json()).toEqual({ first: true, contended: true, after: true, fenced: true });
  });

  it("puts, reads and forgets a cache entry in the CacheObject Durable Object", async () => {
    const cache = await worker.fetch("/cache", post("alpha", { key: "greeting" }));
    expect(await cache.json()).toEqual({ stored: true, forgotten: true });
  });

  it("writes, lists, reads and deletes a file in R2", async () => {
    const files = await worker.fetch("/files", post("alpha", { name: "hello" }));
    expect(await files.json()).toEqual({
      listed: true,
      read: "hello from workerd",
      deleted: true,
      gone: true,
    });
  });
});
