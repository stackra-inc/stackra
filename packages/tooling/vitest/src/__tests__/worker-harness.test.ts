/**
 * Stackra file contract:
 * Purpose: proves `startWorkerHarness` against a fake Miniflare (the real one starts workerd, which the `worker` tier
 *          itself exercises): the options reach Miniflare in its names with unset ones left out, `fetch` answers a
 *          standard Response (no body for a 204), `scheduled` and `queue` reach the Worker's handlers with the
 *          message defaults filled, `dispose` stops it, and a failed start disposes what it started.
 * Boundary: test only; `loadMiniflare` is mocked, nothing starts.
 * Runtime: node (vitest)
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */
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
    expect(created.at(-1)).toEqual({
      modules: true,
      scriptPath: "/svc/dist/worker/worker.js",
      compatibilityDate: "2026-10-06",
      compatibilityFlags: ["nodejs_compat"],
      hyperdrives: { HYPERDRIVE: "postgres://postgres@localhost:6432/app" },
      queueProducers: { QUEUE_DEFAULT: "default" },
      durableObjects: { LOCKS: "LockObject" },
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
