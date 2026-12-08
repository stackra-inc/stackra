/**
 * Stackra file contract:
 * Purpose: `startWorkerHarness(options)`, one Worker on real workerd through Miniflare for a `worker` tier test: it
 *          loads Miniflare (`loadMiniflare`), starts the bundled module with its compatibility date and flags, plain
 *          bindings, Hyperdrive bindings (each straight to the given Postgres URL), queue producers and consumers,
 *          Durable Objects, in-memory KV and R2, and Secrets Store bindings (Miniflare's local store, each given value
 *          written through the store's admin API before the harness is handed back), waits until workerd serves, and
 *          answers a `WorkerHarness`.
 *          The options are written in Miniflare 5's schema, the one wrangler (`catalog:deploy`) locks: every Worker is
 *          an entry of `workers`, each `{ config, dev }`, whose `config` holds the module `manifest`, the typed `env`
 *          bindings, the `exports` (Durable Object classes) and the `triggers` (queue consumers).
 * Boundary: Node side only: the Worker runs in workerd, the test in Node, as a black box through its real handlers.
 *           Needs no Cloudflare account and sends nothing to Cloudflare. A failed start disposes what it started.
 *           Reads the bundled module from disk once; writes nothing.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11); ADR 0182 (test tiers).
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

import type { WorkerHarnessOptions } from "../types/worker-harness-options.type.ts";
import type { WorkerHarness } from "../types/worker-harness.type.ts";
import { loadMiniflare } from "./load-miniflare.function.ts";

/** Statuses whose answer has no body. */
const NO_BODY = new Set([101, 204, 205, 304]);

/**
 * The one Worker's name. Miniflare 5 takes every Worker in its `workers` list, a single one included, and a Durable
 * Object binding names the Worker that exports its class, so the bindings below point at this name.
 */
const WORKER_NAME = "worker";

/**
 * How a Durable Object class stores its state. Runway migrates every Stackra class with `new_sqlite_classes`
 * (`durableObjectMigrationsOf`), so the harness runs them on the same SQLite-backed storage as Cloudflare does.
 */
const DURABLE_OBJECT_STORAGE = "sqlite";

/** One typed `config.env` binding, in Miniflare 5's shape. */
type EnvBinding = Readonly<Record<string, unknown>>;

/** `{ [key]: value }`, or nothing when `value` is unset, so an unset option never reaches Miniflare's strict schema. */
const set = (key: string, value: unknown): Record<string, unknown> =>
  value === undefined ? {} : { [key]: value };

/**
 * The module manifest of the bundle: the one ES module wrangler wrote (`wrangler deploy --dry-run --outdir` bundles
 * the entry and everything it imports into it), named relative to its own folder as workerd resolves it.
 */
function manifestOf(script: string): Record<string, unknown> {
  const path = resolve(script);
  const mainModule = basename(path);
  return {
    mainModule,
    modulesRoot: dirname(path),
    modules: { [mainModule]: { type: "esm", contents: readFileSync(path, "utf8") } },
  };
}

/**
 * Every binding of the Worker as a typed `config.env` entry: a string var is `text` and any other value `json`;
 * Hyperdrive reaches the given URL through `dev.connectionString`; queue producers, KV namespaces, R2 buckets and
 * Durable Objects are local and in memory.
 */
function envOf(options: WorkerHarnessOptions): Record<string, EnvBinding> {
  const env: Record<string, EnvBinding> = {};
  for (const [name, value] of Object.entries(options.bindings ?? {}))
    env[name] = typeof value === "string" ? { type: "text", value } : { type: "json", value };
  for (const [name, connectionString] of Object.entries(options.hyperdrives ?? {}))
    env[name] = { type: "hyperdrive", id: name, dev: { connectionString } };
  for (const [name, queue] of Object.entries(options.queueProducers ?? {}))
    env[name] = { type: "queue", name: queue };
  for (const [name, className] of Object.entries(options.durableObjects ?? {}))
    env[name] = { type: "durable-object", worker: WORKER_NAME, exportName: className };
  for (const name of options.kvNamespaces ?? []) env[name] = { type: "kv", id: name };
  for (const name of options.r2Buckets ?? []) env[name] = { type: "r2", name };
  for (const [name, secret] of Object.entries(options.secretsStoreSecrets ?? {}))
    env[name] = {
      type: "secrets-store-secret",
      storeId: secret.storeId,
      secretName: secret.secretName,
    };
  return env;
}

/** The Durable Object classes the module exports, each once even when several bindings share it. */
function exportsOf(options: WorkerHarnessOptions): Record<string, EnvBinding> {
  const classes = new Set(Object.values(options.durableObjects ?? {}));
  return Object.fromEntries(
    [...classes].map((className) => [
      className,
      { type: "durable-object", storage: DURABLE_OBJECT_STORAGE },
    ]),
  );
}

/** The queue consumer triggers: one per consumed queue, with its batch, retry and dead letter settings. */
function triggersOf(options: WorkerHarnessOptions): Record<string, unknown>[] {
  return Object.entries(options.queueConsumers ?? {}).map(([name, consumer]) => ({
    type: "queue",
    name,
    ...set("maxBatchSize", consumer.maxBatchSize),
    ...set("maxBatchTimeout", consumer.maxBatchTimeout),
    ...set("maxRetries", consumer.maxRetries),
    ...set("deadLetterQueue", consumer.deadLetterQueue),
    ...set("retryDelay", consumer.retryDelay),
  }));
}

/**
 * `options` in Miniflare 5's schema: one entry of `workers`, whose `config` carries the module, dates, flags,
 * bindings, exports and triggers. Nothing is set at the top level, which Miniflare 5 refuses for Worker options.
 */
function miniflareOptionsOf(options: WorkerHarnessOptions): Record<string, unknown> {
  const env = envOf(options);
  const exports = exportsOf(options);
  const triggers = triggersOf(options);
  return {
    workers: [
      {
        config: {
          name: WORKER_NAME,
          compatibilityDate: options.compatibilityDate,
          ...set(
            "compatibilityFlags",
            options.compatibilityFlags && [...options.compatibilityFlags],
          ),
          manifest: manifestOf(options.script),
          ...set("env", Object.keys(env).length > 0 ? env : undefined),
          ...set("exports", Object.keys(exports).length > 0 ? exports : undefined),
          ...set("triggers", triggers.length > 0 ? triggers : undefined),
        },
      },
    ],
  };
}

/**
 * Starts one Worker on workerd.
 *
 * @throws Error when the bundle cannot be read, Miniflare cannot be loaded or the Worker does not start.
 * @example
 * const worker = await startWorkerHarness({ script: "dist/worker/worker.js", compatibilityDate: "2026-10-06",
 *   compatibilityFlags: ["nodejs_compat"], hyperdrives: { HYPERDRIVE: pooledUrl } });
 * const answer = await worker.fetch("/healthz"); // 200
 * await worker.dispose();
 */
export async function startWorkerHarness(options: WorkerHarnessOptions): Promise<WorkerHarness> {
  const settings = miniflareOptionsOf(options);
  const { Miniflare } = await loadMiniflare(options.from ?? process.cwd());
  const miniflare = new Miniflare(settings);
  let url: URL;
  try {
    url = await miniflare.ready;
    // a test's secret values go into the local store before the first request; a binding with none stays unset
    for (const [name, secret] of Object.entries(options.secretsStoreSecrets ?? {}))
      if (secret.value !== undefined)
        // oxlint-disable-next-line no-await-in-loop -- one local store write after the other, before any request
        await (
          await (
            await miniflare.getSecretsStoreSecretAPI(name, WORKER_NAME)
          )()
        ).create(secret.value);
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
      const result = await (
        await miniflare.getWorker(WORKER_NAME)
      ).scheduled({
        cron,
        scheduledTime,
      });
      return { outcome: result.outcome, noRetry: result.noRetry };
    },
    async queue(name, messages) {
      const result = await (
        await miniflare.getWorker(WORKER_NAME)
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
