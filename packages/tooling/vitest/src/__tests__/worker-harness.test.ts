/**
 * Stackra file contract:
 * Purpose: proves `startWorkerHarness` against a fake Miniflare (the real one starts workerd, which the `worker` tier
 *          itself exercises): the options reach Miniflare in its names, inside its `workers` list, with unset ones left out, `fetch` answers a
 *          standard Response (no body for a 204), `scheduled` and `queue` reach the Worker's handlers with the
 *          message defaults filled, `dispose` stops it, and a failed start disposes what it started; and
 *          `workerHarnessFromBuild` reads every binding from the export's build config and gen's facts, the version
 *          metadata binding included (or the Worker could not stamp its version header), and refuses a member with no
 *          export.
 * Boundary: test only; `loadMiniflare` is mocked, nothing starts.
 * Runtime: node (vitest)
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import type { MiniflareInstance } from "../types/miniflare-instance.type.ts";

const created: Record<string, unknown>[] = [];
const disposed: string[] = [];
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

      async dispose() {
        disposed.push("disposed");
      }
    },
  }),
}));

const { startWorkerHarness } = await import("../functions/start-worker-harness.function.ts");
const { workerHarnessFromBuild } =
  await import("../functions/worker-harness-from-build.function.ts");

describe("startWorkerHarness", () => {
  it("starts Miniflare with the options and drives fetch, scheduled and queue", async () => {
    const worker = await startWorkerHarness({
      script: "/svc/dist/worker/worker.js",
      compatibilityDate: "2026-10-06",
      compatibilityFlags: ["nodejs_compat"],
      hyperdrives: { HYPERDRIVE: "postgres://postgres@localhost:6432/app" },
      queueProducers: { QUEUE_DEFAULT: "default" },
      durableObjects: { LOCKS: "LockObject" },
    });
    // Miniflare 5 takes the Worker's options only inside its `workers` list
    expect(created.at(-1)).toEqual({
      workers: [
        {
          name: "worker",
          modules: true,
          scriptPath: "/svc/dist/worker/worker.js",
          compatibilityDate: "2026-10-06",
          compatibilityFlags: ["nodejs_compat"],
          hyperdrives: { HYPERDRIVE: "postgres://postgres@localhost:6432/app" },
          queueProducers: { QUEUE_DEFAULT: "default" },
          durableObjects: { LOCKS: "LockObject" },
        },
      ],
    });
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
    await expect(
      startWorkerHarness({ script: "/svc/w.js", compatibilityDate: "2026-10-06" }),
    ).rejects.toThrow("workerd did not start");
    expect(disposed).toHaveLength(2);
    failStart = false;
  });
});

describe("workerHarnessFromBuild", () => {
  it("starts the exported build with its bindings, the version metadata included", async () => {
    const root = mkdtempSync(join(tmpdir(), "stackra-worker-harness-"));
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
    const options =
      (created.at(-1)?.["workers"] as Record<string, unknown>[] | undefined)?.[0] ?? {};
    expect(options).toMatchObject({
      scriptPath: join(root, "dist/worker/worker.js"),
      compatibilityDate: "2026-10-06",
      compatibilityFlags: ["nodejs_compat"],
      hyperdrives: { HYPERDRIVE: "postgres://stackra_app@localhost:6432/postgres" },
      queueProducers: {
        QUEUE_DEFAULT: "staging-default",
        QUEUE_BILLING_EVENTS: "staging-billing-events",
      },
      // Only the consumed queue gets a consumer, delivering at once.
      queueConsumers: { "staging-default": { maxBatchSize: 1, maxBatchTimeout: 0 } },
      durableObjects: { LOCKS: "LockObject" },
      kvNamespaces: ["CACHE"],
      r2Buckets: ["FILES"],
    });
    const bindings = options["bindings"] as Record<string, unknown>;
    expect(bindings["NOTES_API_KEY"]).toBe("test-key");
    expect(bindings["CF_VERSION_METADATA"]).toMatchObject({ tag: "" });
    expect((bindings["CF_VERSION_METADATA"] as { id: string }).id).toMatch(/^[0-9a-f-]{36}$/);
    await worker.dispose();
  });

  it("refuses a member whose Workers build was never exported", async () => {
    const root = mkdtempSync(join(tmpdir(), "stackra-worker-harness-"));
    await expect(workerHarnessFromBuild({ root, bundle: false })).rejects.toThrow(
      "stackra runway workers:export",
    );
  });
});
