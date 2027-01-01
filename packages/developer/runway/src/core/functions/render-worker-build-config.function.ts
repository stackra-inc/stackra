/**
 * Stackra file contract:
 * Purpose: `renderWorkerBuildConfig(facts, options)`, the id-free wrangler config of a generated Workers service that
 *          `stackra runway workers:export` writes beside gen's facts (`WORKER_SERVICE_FILES.build`): the name, the
 *          entry module relative to the config's folder, the compatibility date and flags, the Durable Object classes
 *          with their migrations, the queue producers, the Cron Triggers and the version metadata binding. It is what
 *          `stackra build` bundles with `wrangler deploy --dry-run` and what the `worker` test tier starts Miniflare
 *          from, with no Cloudflare account and no deploy-job environment.
 * Boundary: pure; names only. Throws `queueNamePrefixOf`'s `RunwayInvalidError` for a queue name prefix that does not
 *           render. It holds no Hyperdrive, KV, R2 or Secrets Store block (those need ids from a deploy job):
 *           a local run binds them itself (Miniflare's `hyperdrives`, an in-memory bucket). Never uploaded: the deploy
 *           config is `renderWorkerServiceConfig`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 2 and 11).
 */
import { durableObjectMigrationsOf } from "#core/functions/durable-object-migrations-of.function";
import { queueNamePrefixOf } from "#core/functions/queue-name-prefix-of.function";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { RenderWorkerBuildConfigOptions } from "#core/types/render-worker-build-config-options.type";

/**
 * The id-free build config of `facts`.
 *
 * @example
 * renderWorkerBuildConfig(facts, { name: "example-staging", compatibilityDate: "2026-10-06", main: "../entry/worker.ts",
 *   service, environment: "staging" });
 * // { name: "example", main: "../entry/worker.ts", compatibility_date: "2026-10-06", compatibility_flags: ["nodejs_compat"], … }
 */
export function renderWorkerBuildConfig(
  facts: WorkerBuildFacts,
  options: RenderWorkerBuildConfigOptions,
): Record<string, unknown> {
  const classes = facts.durableObjects.map((row) => row.className);
  // The same names the deploy renders for this environment (`queueNamePrefixOf`), so a local run matches it.
  const prefix =
    facts.queues.length === 0
      ? ""
      : queueNamePrefixOf(
          options.service.queues.namePrefix,
          options.environment,
          options.member ?? facts.member,
        );
  return {
    name: options.name,
    main: options.main,
    // MikroORM looks compiled entity functions up by class name. keep_names keeps those names through minify
    // (wrangler defaults it on; rolldown does not), so an AOT Worker does not fall back to new Function and throw EvalError.
    keep_names: true,
    compatibility_date: options.compatibilityDate,
    compatibility_flags: [
      ...new Set([...facts.compatibilityFlags, ...(options.compatibilityFlags ?? [])]),
    ],
    ...(classes.length === 0
      ? {}
      : {
          durable_objects: {
            bindings: facts.durableObjects.map((row) => ({
              name: row.binding,
              class_name: row.className,
            })),
          },
          // A local build has no live state: every class is new, in gen's order.
          migrations: durableObjectMigrationsOf(classes, undefined, facts.member).migrations,
        }),
    ...(facts.queues.length === 0
      ? {}
      : {
          queues: {
            producers: facts.queues.map((queue) => ({
              binding: queue.binding,
              queue: `${prefix}${queue.name}`,
            })),
          },
        }),
    triggers: { crons: [...new Set(facts.crons.map((row) => row.cron))] },
    version_metadata: { binding: facts.versionProof.binding },
  };
}
