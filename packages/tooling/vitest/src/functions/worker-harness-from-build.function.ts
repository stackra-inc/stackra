/**
 * Stackra file contract:
 * Purpose: `workerHarnessFromBuild(options)`, a `WorkerHarness` for a generated Stackra service straight from what
 *          `stackra runway workers:export` wrote under the member (ADR 0542): it bundles the Worker with the member's own
 *          wrangler (`wrangler deploy --dry-run --outdir` on `.stackra/worker/wrangler.jsonc`, the bundle the target
 *          uploads), then starts it with every binding read from that build config and gen's facts
 *          (`.stackra/worker/stackra-worker.json`): the compatibility date and flags, the Durable Object classes, the
 *          queue producers and the consumers of every queue the Worker consumes, the Hyperdrive binding pointed at the
 *          given Postgres URL, its KV namespaces and R2 buckets in memory, and the version metadata binding as
 *          `wrangler dev` gives it (`{ id, tag, timestamp }`, a fresh id per start), so the Worker stamps its version
 *          header (`x-stackra-version`) here as it does on Cloudflare and the smoke test can prove it. No option is a literal of the harness.
 * Boundary: runs one `pnpm exec wrangler` in the member folder and starts workerd; writes only the bundle under
 *           `dist/worker/`. Refuses, naming the command to run, when the build config or the facts are missing.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1, 2, 10 and 11).
 */
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { promisify } from "node:util";

import type { WorkerHarness } from "../types/worker-harness.type.ts";
import { startWorkerHarness } from "./start-worker-harness.function.ts";

/** Where the export writes the build config and gen writes the facts, relative to the member root. */
const BUILD_CONFIG = ".stackra/worker/wrangler.jsonc";
const FACTS = ".stackra/worker/stackra-worker.json";

/** Where the bundle goes, relative to the member root. */
const OUT_DIR = "dist/worker";

/** What the harness reads of the build config. */
interface BuildConfig {
  readonly main: string;
  readonly compatibility_date: string;
  readonly compatibility_flags?: readonly string[];
  readonly durable_objects?: { readonly bindings: readonly { name: string; class_name: string }[] };
  readonly queues?: { readonly producers: readonly { binding: string; queue: string }[] };
  readonly version_metadata?: { readonly binding: string };
}

/** What the harness reads of gen's facts. */
interface BuildFacts {
  readonly queues: readonly { binding: string; consume: boolean }[];
  readonly database?: { readonly binding: string };
  readonly buckets: readonly { binding: string }[];
  readonly kv: readonly { binding: string }[];
}

/** A JSON file with leading `//` comment lines (the export's header), parsed. */
function readJsonc<T>(path: string): T {
  const text = readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
  return JSON.parse(text) as T;
}

/**
 * Bundles and starts the generated service at `root`.
 *
 * @param options - the member `root`, the Postgres URL its Hyperdrive binding reaches (`database`), extra plain
 *                  `bindings` (vars and secrets for the test), and `bundle: false` to reuse an existing bundle.
 * @throws Error when the export has not run, the bundle fails or the Worker does not start.
 * @example
 * const worker = await workerHarnessFromBuild({ root: process.cwd(), database: workerTestDatabase()?.pooled });
 */
export async function workerHarnessFromBuild(options: {
  readonly root: string;
  readonly database?: string | undefined;
  readonly bindings?: Readonly<Record<string, unknown>> | undefined;
  readonly bundle?: boolean | undefined;
}): Promise<WorkerHarness> {
  const { root } = options;
  const configPath = join(root, BUILD_CONFIG);
  const factsPath = join(root, FACTS);
  if (!existsSync(configPath) || !existsSync(factsPath))
    throw new Error(
      `${root} has no exported Workers build: run \`stackra runway workers:export --env <environment>\` first`,
    );
  const config = readJsonc<BuildConfig>(configPath);
  const facts = readJsonc<BuildFacts>(factsPath);
  if (options.bundle !== false)
    await promisify(execFile)(
      "pnpm",
      ["exec", "wrangler", "deploy", "--dry-run", "--outdir", OUT_DIR, "--config", BUILD_CONFIG],
      { cwd: root, maxBuffer: 64 * 1024 * 1024 },
    );
  // wrangler names the bundle after the entry module.
  const script = join(root, OUT_DIR, basename(config.main).replace(/\.[cm]?[jt]sx?$/, ".js"));
  const producers = config.queues?.producers ?? [];
  const queueOf = new Map(producers.map((row) => [row.binding, row.queue]));
  const consumed = facts.queues
    .filter((queue) => queue.consume)
    .map((queue) => queueOf.get(queue.binding))
    .filter((name): name is string => name !== undefined);
  return startWorkerHarness({
    script,
    from: root,
    compatibilityDate: config.compatibility_date,
    compatibilityFlags: config.compatibility_flags,
    // The version metadata first, so a test's own bindings may replace it.
    bindings:
      config.version_metadata === undefined
        ? options.bindings
        : {
            [config.version_metadata.binding]: {
              id: randomUUID(),
              tag: "",
              timestamp: new Date().toISOString(),
            },
            ...options.bindings,
          },
    hyperdrives:
      facts.database === undefined || options.database === undefined
        ? undefined
        : { [facts.database.binding]: options.database },
    queueProducers: Object.fromEntries(producers.map((row) => [row.binding, row.queue])),
    // Each consumed queue delivers at once in a test: one message per batch, no wait.
    queueConsumers: Object.fromEntries(
      consumed.map((name) => [name, { maxBatchSize: 1, maxBatchTimeout: 0 }]),
    ),
    durableObjects: Object.fromEntries(
      (config.durable_objects?.bindings ?? []).map((row) => [row.name, row.class_name]),
    ),
    kvNamespaces: facts.kv.map((row) => row.binding),
    r2Buckets: facts.buckets.map((row) => row.binding),
  });
}
