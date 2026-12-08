/**
 * Stackra file contract:
 * Purpose: proves `startWorkerHarness` against a fake Miniflare (the real one starts workerd, which the `worker` tier
 *          itself exercises): the options reach Miniflare in its version 5 schema (one `workers` entry whose `config`
 *          carries the module manifest, typed `env` bindings, Durable Object `exports` and queue `triggers`), with
 *          unset ones left out, a Secrets Store binding's given value written through the local store's admin API
 *          before the harness is handed back, `fetch` answers a
 *          standard Response (no body for a 204), `scheduled` and `queue` reach the Worker's handlers with the
 *          message defaults filled, `dispose` stops it, and a failed start disposes what it started; and
 *          `workerHarnessFromBuild` reads every binding from the export's build config and gen's facts, the version
 *          metadata binding included (or the Worker could not stamp its version header), and refuses a member with no
 *          export.
 * Boundary: test only; `loadMiniflare` is mocked, nothing starts. Bundles are small files in a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import type { MiniflareInstance } from "../types/miniflare-instance.type.ts";

const created: Record<string, unknown>[] = [];
const disposed: string[] = [];
/** The Secrets Store values the harness wrote, as [binding, worker, value]. */
const storeWrites: [string, string | undefined, string][] = [];
let failStart = false;

vi.mock("../functions/load-miniflare.function.ts", () => ({
  loadMiniflare: async () => ({
    Miniflare: class implements MiniflareInstance {
      readonly ready: Promise<URL>;

      constructor(options: Record<string, unknown>) {
        created.push(options);
        this.ready = failStart
          ? Promise.reject(new Error("workerd did not start"))
          : Promise.resolve(new URL("http://127.0.0.1:8787/"));
      }

      async dispatchFetch(input: string) {
        const status = input.endsWith("/empty") ? 204 : 200;
        return {
          status,
          statusText: "OK",
          headers: [["x-stackra-version", "v1"]] as [string, string][],
          arrayBuffer: async () => new TextEncoder().encode(`served ${input}`).buffer,
        };
      }

      async getWorker() {
        return {
          scheduled: async (options: { cron: string; scheduledTime: Date }) => ({
            outcome: options.cron === "* * * * *" ? "ok" : "exception",
            noRetry: false,
          }),
          queue: async (_name: string, messages: readonly { id: string; attempts: number }[]) => ({
            outcome: "ok",
            ackAll: false,
            retryBatch: { retry: false },
            explicitAcks: messages.filter((message) => message.attempts === 1).map((m) => m.id),
            retryMessages: [],
          }),
        };
      }

      async getSecretsStoreSecretAPI(bindingName: string, workerName?: string) {
        return async () => ({
          create: async (value: string) => {
            storeWrites.push([bindingName, workerName, value]);
            return "secret-id";
          },
        });
      }

      async dispose() {
        disposed.push("disposed");
      }
    },
  }),
}));

const { startWorkerHarness } = await import("../functions/start-worker-harness.function.ts");

/** The `config` of the one Worker the last fake Miniflare was started with, or `{}`. */
function lastConfig(): Record<string, unknown> {
  const workers = created.at(-1)?.["workers"] as { config?: Record<string, unknown> }[] | undefined;
  return workers?.[0]?.config ?? {};
}

/** The source of every fake bundle: Miniflare is mocked, so it only has to be read. */
const BUNDLE = "export default { fetch: () => new Response('ok') };";

/** A fake bundle at `<temporary folder>/dist/worker/worker.js`, answered with its folder and path. */
function fakeBundle(): { root: string; script: string } {
  const root = mkdtempSync(join(tmpdir(), "stackra-worker-bundle-"));
  mkdirSync(join(root, "dist/worker"), { recursive: true });
  const script = join(root, "dist/worker/worker.js");
  writeFileSync(script, BUNDLE);
  return { root, script };
}
const { workerHarnessFromBuild } =
  await import("../functions/worker-harness-from-build.function.ts");

describe("startWorkerHarness", () => {
  it("starts Miniflare with the options and drives fetch, scheduled and queue", async () => {
    const { script } = fakeBundle();
    const worker = await startWorkerHarness({
      script,
      compatibilityDate: "2026-10-06",
      compatibilityFlags: ["nodejs_compat"],
      bindings: { API_KEY: "test-key", LIMITS: { max: 2 } },
      hyperdrives: { HYPERDRIVE: "postgres://postgres@localhost:6432/app" },
      queueProducers: { QUEUE_DEFAULT: "default" },
      queueConsumers: { default: { maxBatchSize: 1, maxBatchTimeout: 0 } },
      durableObjects: { LOCKS: "LockObject", LEASES: "LockObject", CACHE_OBJECTS: "CacheObject" },
      kvNamespaces: ["CACHE"],
      r2Buckets: ["FILES"],
      secretsStoreSecrets: {
        ROOT_KEYS: { storeId: "store", secretName: "TENANT_ROOT_KEYS", value: "r1:test" },
        UNSET: { storeId: "store", secretName: "NEVER_SET" },
      },
    });
    // Miniflare 5: one `workers` entry, everything of the Worker inside its `config`, nothing at the top level
    expect(created.at(-1)).toEqual({
      workers: [
        {
          config: {
            name: "worker",
            compatibilityDate: "2026-10-06",
            compatibilityFlags: ["nodejs_compat"],
            manifest: {
              mainModule: "worker.js",
              modulesRoot: dirname(script),
              modules: { "worker.js": { type: "esm", contents: BUNDLE } },
            },
            env: {
              API_KEY: { type: "text", value: "test-key" },
              LIMITS: { type: "json", value: { max: 2 } },
              HYPERDRIVE: {
                type: "hyperdrive",
                id: "HYPERDRIVE",
                dev: { connectionString: "postgres://postgres@localhost:6432/app" },
              },
              QUEUE_DEFAULT: { type: "queue", name: "default" },
              LOCKS: { type: "durable-object", worker: "worker", exportName: "LockObject" },
              LEASES: { type: "durable-object", worker: "worker", exportName: "LockObject" },
              CACHE_OBJECTS: {
                type: "durable-object",
                worker: "worker",
                exportName: "CacheObject",
              },
              CACHE: { type: "kv", id: "CACHE" },
              FILES: { type: "r2", name: "FILES" },
              ROOT_KEYS: {
                type: "secrets-store-secret",
                storeId: "store",
                secretName: "TENANT_ROOT_KEYS",
              },
              UNSET: { type: "secrets-store-secret", storeId: "store", secretName: "NEVER_SET" },
            },
            // Each class once, on the SQLite storage Runway migrates every Stackra class to
            exports: {
              LockObject: { type: "durable-object", storage: "sqlite" },
              CacheObject: { type: "durable-object", storage: "sqlite" },
            },
            triggers: [{ type: "queue", name: "default", maxBatchSize: 1, maxBatchTimeout: 0 }],
          },
        },
      ],
    });
    // the value given is written into the local store before the harness is handed back; the other stays unset
    expect(storeWrites).toEqual([["ROOT_KEYS", "worker", "r1:test"]]);
    const answer = await worker.fetch("/healthz");
    expect(answer).toBeInstanceOf(Response);
    expect(answer.headers.get("x-stackra-version")).toBe("v1");
    expect(await answer.text()).toBe("served http://127.0.0.1:8787/healthz");
    expect((await worker.fetch("/empty")).status).toBe(204);
    expect(await worker.scheduled("* * * * *")).toEqual({ outcome: "ok", noRetry: false });
    const outcome = await worker.queue("default", [
      { id: "m1", body: { a: 1 } },
      { body: 2, attempts: 2 },
    ]);
    expect(outcome.explicitAcks).toEqual(["m1"]);
    await worker.dispose();
    expect(disposed).toHaveLength(1);
  });

  it("disposes what it started when workerd does not start", async () => {
    failStart = true;
    const { script } = fakeBundle();
    await expect(startWorkerHarness({ script, compatibilityDate: "2026-10-06" })).rejects.toThrow(
      "workerd did not start",
    );
    // Nothing unset reaches Miniflare's strict schema: no env, exports or triggers for a Worker without them
    expect(Object.keys(lastConfig())).toEqual(["name", "compatibilityDate", "manifest"]);
    expect(disposed).toHaveLength(2);
    failStart = false;
  });
});

describe("workerHarnessFromBuild", () => {
  it("starts the exported build with its bindings, the version metadata included", async () => {
    // `bundle: false` reuses the bundle wrangler would have written under dist/worker
    const { root } = fakeBundle();
    mkdirSync(join(root, ".stackra/worker"), { recursive: true });
    writeFileSync(
      join(root, ".stackra/worker/wrangler.jsonc"),
      [
        "// Generated by `stackra runway workers:export --env staging`.",
        JSON.stringify({
          main: "../entry/worker.ts",
          compatibility_date: "2026-10-06",
          compatibility_flags: ["nodejs_compat"],
          durable_objects: { bindings: [{ name: "LOCKS", class_name: "LockObject" }] },
          queues: {
            producers: [
              { binding: "QUEUE_DEFAULT", queue: "staging-default" },
              { binding: "QUEUE_BILLING_EVENTS", queue: "staging-billing-events" },
            ],
          },
          version_metadata: { binding: "CF_VERSION_METADATA" },
        }),
      ].join("\n"),
    );
    writeFileSync(
      join(root, ".stackra/worker/stackra-worker.json"),
      JSON.stringify({
        queues: [
          { binding: "QUEUE_DEFAULT", consume: true },
          { binding: "QUEUE_BILLING_EVENTS", consume: false },
        ],
        database: { binding: "HYPERDRIVE" },
        buckets: [{ binding: "FILES" }],
        kv: [{ binding: "CACHE" }],
      }),
    );
    const worker = await workerHarnessFromBuild({
      root,
      database: "postgres://stackra_app@localhost:6432/postgres",
      bindings: { NOTES_API_KEY: "test-key" },
      bundle: false,
    });
    const config = lastConfig();
    expect(config).toMatchObject({
      compatibilityDate: "2026-10-06",
      compatibilityFlags: ["nodejs_compat"],
      manifest: { mainModule: "worker.js", modulesRoot: join(root, "dist/worker") },
      exports: { LockObject: { type: "durable-object", storage: "sqlite" } },
      // Only the consumed queue gets a consumer, delivering at once.
      triggers: [{ type: "queue", name: "staging-default", maxBatchSize: 1, maxBatchTimeout: 0 }],
    });
    const env = config["env"] as Record<string, Record<string, unknown>>;
    expect(env).toMatchObject({
      HYPERDRIVE: {
        type: "hyperdrive",
        dev: { connectionString: "postgres://stackra_app@localhost:6432/postgres" },
      },
      QUEUE_DEFAULT: { type: "queue", name: "staging-default" },
      QUEUE_BILLING_EVENTS: { type: "queue", name: "staging-billing-events" },
      LOCKS: { type: "durable-object", worker: "worker", exportName: "LockObject" },
      CACHE: { type: "kv" },
      FILES: { type: "r2" },
      NOTES_API_KEY: { type: "text", value: "test-key" },
    });
    // The version metadata binding as `wrangler dev` gives it, so the Worker stamps its version header
    expect(env["CF_VERSION_METADATA"]).toMatchObject({ type: "json", value: { tag: "" } });
    const version = env["CF_VERSION_METADATA"]?.["value"] as { id?: string } | undefined;
    expect(version?.id).toMatch(/^[0-9a-f-]{36}$/);
    await worker.dispose();
  });

  it("refuses a member whose Workers build was never exported", async () => {
    const root = mkdtempSync(join(tmpdir(), "stackra-worker-harness-"));
    await expect(workerHarnessFromBuild({ root, bundle: false })).rejects.toThrow(
      "stackra runway workers:export",
    );
  });
});
