/**
 * Stackra file contract:
 * Purpose: `WorkerHarnessOptions`, what `startWorkerHarness` starts one Worker with on real workerd through Miniflare:
 *          the bundled module, its compatibility date and flags, its plain bindings, its Hyperdrive bindings (each a
 *          Postgres URL, a pgbouncer in transaction mode standing in for Hyperdrive), its queue producers and
 *          consumers, its Durable Object classes, the KV namespaces and R2 buckets it binds (in memory), and its
 *          Secrets Store bindings (Miniflare's local store, with the values a test gives).
 * Boundary: a type only. Every value comes from the generated build config and facts (`workerHarnessFromBuild`) or the
 *           test, never from literals in the harness. No value here reaches Cloudflare: Miniflare runs locally.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */
import type { WorkerHarnessQueueConsumer } from "./worker-harness-queue-consumer.type.ts";
import type { WorkerHarnessStoreSecret } from "./worker-harness-store-secret.type.ts";

/** The options of one harness. */
export interface WorkerHarnessOptions {
  /** The bundled Worker module (`wrangler deploy --dry-run --outdir` output). */
  readonly script: string;

  /** The compatibility date (the build config's). */
  readonly compatibilityDate: string;

  /** The compatibility flags (`nodejs_compat`). */
  readonly compatibilityFlags?: readonly string[] | undefined;

  /** Plain bindings (vars), JSON values. */
  readonly bindings?: Readonly<Record<string, unknown>> | undefined;

  /** Hyperdrive bindings: binding name to the Postgres URL it reaches. */
  readonly hyperdrives?: Readonly<Record<string, string>> | undefined;

  /** Queue producers: binding name to queue name. */
  readonly queueProducers?: Readonly<Record<string, string>> | undefined;

  /** Queue consumers: queue name to its settings. */
  readonly queueConsumers?: Readonly<Record<string, WorkerHarnessQueueConsumer>> | undefined;

  /** Durable Object bindings: binding name to the class the module exports. */
  readonly durableObjects?: Readonly<Record<string, string>> | undefined;

  /** KV namespace bindings, in memory. */
  readonly kvNamespaces?: readonly string[] | undefined;

  /** R2 bucket bindings, in memory. */
  readonly r2Buckets?: readonly string[] | undefined;

  /** Secrets Store bindings: binding name to the store secret it reads, in Miniflare's local store. */
  readonly secretsStoreSecrets?: Readonly<Record<string, WorkerHarnessStoreSecret>> | undefined;

  /** The folder Miniflare is resolved from when it is not importable directly (the member root; default the cwd). */
  readonly from?: string | undefined;
}
