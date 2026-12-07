/**
 * Stackra file contract:
 * Purpose: `renderWorkerDevConfig(build, facts)`, the local `wrangler dev` config of a generated Workers service that
 *          `stackra dev` writes beside the build config (`WORKER_SERVICE_FILES.dev`) when the dev environment runs on
 *          Workers: the id-free build config `stackra runway workers:export --env dev` wrote (name, entry, compatibility,
 *          Durable Objects with their migrations, queue producers, Cron Triggers, version metadata), plus what a local
 *          run binds itself: the plain vars of a developer machine (`WORKER_DEV_SETTINGS.vars`), the Hyperdrive binding
 *          with a stand-in id (its connection string comes from the environment `wrangler dev` reads, never this file),
 *          a local consumer for every queue the Worker consumes (so a job or an event published in dev is delivered),
 *          and local KV namespaces and R2 buckets named after their bindings. `wrangler dev` keeps their state on disk.
 * Boundary: pure; names only. No id, no secret and no URL enters the file: the Hyperdrive id is a stand-in, KV and R2
 *           are local, and the database URL travels in the variable `WORKER_DEV_SETTINGS.hyperdriveLocalVariablePrefix`
 *           names. A queue the facts consume but the build config does not produce is skipped (the export renders
 *           every queue as a producer, so that never happens for an exported build).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 3, 4 and 11); STA-3294 (Q10: `stackra dev` on Workers, no Docker).
 */
import { WORKER_DEV_SETTINGS } from "#core/constants/worker-dev-settings.constant";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** A queue producer as the build config writes it. */
type Producer = { readonly binding: string; readonly queue: string };

/** The producers of a parsed build config, or none. */
function producersOf(build: Readonly<Record<string, unknown>>): Producer[] {
  const queues = build["queues"];
  const producers =
    typeof queues === "object" && queues !== null
      ? (queues as { readonly producers?: unknown }).producers
      : undefined;
  return Array.isArray(producers)
    ? producers.filter(
        (row): row is Producer =>
          typeof row === "object" &&
          row !== null &&
          typeof (row as Producer).binding === "string" &&
          typeof (row as Producer).queue === "string",
      )
    : [];
}

/** A local R2 bucket name for a binding: lower case, dashes, prefixed with the member (`example-files`). */
const bucketOf = (member: string, binding: string): string =>
  `${member}-${binding.toLowerCase().replaceAll("_", "-")}`;

/**
 * The local dev config of a Workers service.
 *
 * @param build - the build config `stackra runway workers:export --env dev` wrote, parsed.
 * @param facts - gen's facts of the service, as the export checked them.
 * @example
 * renderWorkerDevConfig(build, facts).hyperdrive;
 * // [{ binding: "HYPERDRIVE", id: "00000000000000000000000000000000" }]
 */
export function renderWorkerDevConfig(
  build: Readonly<Record<string, unknown>>,
  facts: WorkerBuildFacts,
): Record<string, unknown> {
  const producers = producersOf(build);
  const queueOf = new Map(producers.map((row) => [row.binding, row.queue]));
  const { consumer } = WORKER_DEV_SETTINGS;
  const consumers = facts.queues
    .filter((queue) => queue.consume)
    .map((queue) => queueOf.get(queue.binding))
    .filter((name): name is string => name !== undefined)
    .map((queue) => ({
      queue,
      max_batch_size: consumer.maxBatchSize,
      max_batch_timeout: consumer.maxBatchTimeout,
      max_retries: consumer.maxRetries,
    }));
  const existingVars = build["vars"];
  return {
    ...build,
    // The build config holds no vars today; any it gains stay, and the developer-machine ones win.
    vars: {
      ...(typeof existingVars === "object" && existingVars !== null ? existingVars : {}),
      ...WORKER_DEV_SETTINGS.vars,
    },
    ...(facts.database === undefined
      ? {}
      : {
          hyperdrive: [{ binding: facts.database.binding, id: WORKER_DEV_SETTINGS.hyperdriveId }],
        }),
    ...(producers.length === 0 ? {} : { queues: { producers, consumers } }),
    ...(facts.kv.length === 0
      ? {}
      : { kv_namespaces: facts.kv.map((row) => ({ binding: row.binding, id: row.binding })) }),
    ...(facts.buckets.length === 0
      ? {}
      : {
          r2_buckets: facts.buckets.map((row) => ({
            binding: row.binding,
            bucket_name: bucketOf(facts.member, row.binding),
          })),
        }),
  };
}
