/**
 * Stackra file contract:
 * Purpose: `startWorkerHarness(options)`, one Worker on real workerd through Miniflare for a `worker` tier test: it
 *          loads Miniflare (`loadMiniflare`), starts the bundled module with its compatibility date and flags, plain
 *          bindings, Hyperdrive bindings (each straight to the given Postgres URL), queue producers and consumers,
 *          Durable Objects and in-memory KV and R2, waits until workerd serves, and answers a `WorkerHarness`.
 * Boundary: Node side only: the Worker runs in workerd, the test in Node, as a black box through its real handlers.
 *           Needs no Cloudflare account and sends nothing to Cloudflare. A failed start disposes what it started.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11); ADR 0182 (test tiers).
 */
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

import type { WorkerHarnessOptions } from "../types/worker-harness-options.type.ts";
import type { WorkerHarness } from "../types/worker-harness.type.ts";
import { loadMiniflare } from "./load-miniflare.function.ts";

/** Statuses whose answer has no body. */
const NO_BODY = new Set([101, 204, 205, 304]);

/** `{ [key]: value }`, or nothing when `value` is unset. */
const set = (key: string, value: unknown): Record<string, unknown> =>
  value === undefined ? {} : { [key]: value };

/** The one Worker's name: Miniflare 5 takes every Worker in its `workers` list, a single one included. */
const WORKER_NAME = "worker";

/**
 * `options` in Miniflare's option names, leaving out what is unset: the Worker's own options (its module, dates, flags
 * and bindings) inside the `workers` list Miniflare 5 requires, never at the top level, which it refuses.
 */
function miniflareOptions(options: WorkerHarnessOptions): Record<string, unknown> {
  return { workers: [workerOptions(options)] };
}

/** The options of the one Worker. */
function workerOptions(options: WorkerHarnessOptions): Record<string, unknown> {
  return {
    name: WORKER_NAME,
    modules: true,
    scriptPath: resolve(options.script),
    compatibilityDate: options.compatibilityDate,
    ...set("compatibilityFlags", options.compatibilityFlags && [...options.compatibilityFlags]),
    ...set("bindings", options.bindings),
    ...set("hyperdrives", options.hyperdrives),
    ...set("queueProducers", options.queueProducers),
    ...set("queueConsumers", options.queueConsumers),
    ...set("durableObjects", options.durableObjects),
    ...set("kvNamespaces", options.kvNamespaces && [...options.kvNamespaces]),
    ...set("r2Buckets", options.r2Buckets && [...options.r2Buckets]),
  };
}

/**
 * Starts one Worker on workerd.
 *
 * @throws Error when Miniflare cannot be loaded or the Worker does not start.
 * @example
 * const worker = await startWorkerHarness({ script: "dist/worker/worker.js", compatibilityDate: "2026-10-06",
 *   compatibilityFlags: ["nodejs_compat"], hyperdrives: { HYPERDRIVE: pooledUrl } });
 * const answer = await worker.fetch("/healthz"); // 200
 * await worker.dispose();
 */
export async function startWorkerHarness(options: WorkerHarnessOptions): Promise<WorkerHarness> {
  const { Miniflare } = await loadMiniflare(options.from ?? process.cwd());
  const miniflare = new Miniflare(miniflareOptions(options));
  let url: URL;
  try {
    url = await miniflare.ready;
  } catch (error) {
    await miniflare.dispose().catch(() => undefined);
    throw error;
  }
  return {
    url,
    async fetch(input, init) {
      const answer = await miniflare.dispatchFetch(
        new URL(input, url).href,
        init as unknown as Record<string, unknown> | undefined,
      );
      // A standard Response, so a test never depends on Miniflare's own classes.
      return new Response(NO_BODY.has(answer.status) ? null : await answer.arrayBuffer(), {
        status: answer.status,
        statusText: answer.statusText,
        headers: new Headers([...answer.headers]),
      });
    },
    async scheduled(cron, scheduledTime = new Date()) {
      const result = await (await miniflare.getWorker()).scheduled({ cron, scheduledTime });
      return { outcome: result.outcome, noRetry: result.noRetry };
    },
    async queue(name, messages) {
      const result = await (
        await miniflare.getWorker()
      ).queue(
        name,
        messages.map((message) => ({
          id: message.id ?? randomUUID(),
          timestamp: message.timestamp ?? new Date(),
          attempts: message.attempts ?? 1,
          body: message.body,
        })),
      );
      return {
        outcome: result.outcome,
        ackAll: result.ackAll,
        retryBatch: result.retryBatch,
        explicitAcks: [...result.explicitAcks],
        retryMessages: [...result.retryMessages],
      };
    },
    async dispose() {
      await miniflare.dispose();
    },
  };
}
