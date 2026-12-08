/**
 * Stackra file contract:
 * Purpose: `renderWorkerBindings`, the wrangler binding blocks of a generated Workers service for one environment: from
 *          gen's `WorkerBuildFacts` and the member's `WorkerServiceSettings`, with each id read from the job environment
 *          by the env var the settings name. Queues get their `namePrefix` rendered for the environment
 *          (`queueNamePrefixOf`: `{environment}-` by default, so staging and production never share a queue or its
 *          one consumer), consumer limits (all, then per queue) and dead letter queue; Durable Objects get one `new_sqlite_classes` migration tag per class, named by the class
 *          so the tags are stable and a deploy can compare them with the live ones (ordered from `live` by
 *          `durableObjectMigrationsOf`); crons and the version metadata binding come from the facts; the Secrets Store
 *          block only for the secrets the settings move there, each store name resolved for the environment
 *          (`secretsStoreNamesOf`: its override, then `{environment}` replaced, STA-3796); `placement` from the
 *          settings.
 * Boundary: pure: `env` is passed in, nothing is read from the process. An unset or malformed id refuses with a
 *           `RunwayInvalidError` naming the env var, never a value; every problem of one render is reported together.
 *           The blocks never clash with `renderWranglerConfig`'s operational keys, so both render into one file
 *           (`renderWorkerServiceConfig`).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2, 3 and 4); ADR 0519 (amended by 0542); ADR 0173 (names in git, values
 *                     from the job environment).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { durableObjectMigrationsOf } from "#core/functions/durable-object-migrations-of.function";
import { queueNamePrefixOf } from "#core/functions/queue-name-prefix-of.function";
import { secretsStoreNamesOf } from "#core/functions/secrets-store-names-of.function";
import type { RenderWorkerBindingsOptions } from "#core/types/render-worker-bindings-options.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";
import type { WranglerBindings } from "#core/types/wrangler-bindings.type";

/** A binding id wrangler accepts (a 32-hex Hyperdrive, KV or store id); nothing that could break out of JSON. */
const ID = /^[A-Za-z0-9-]+$/;

/** An R2 bucket name: 3 to 63 lower-case letters, digits and inner dashes. */
const BUCKET = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

/** The longest Cloudflare Queues name. */
const QUEUE_NAME_MAX = 63;

/**
 * The binding blocks of `facts` under `settings` in an environment whose values are `env`.
 *
 * @param facts - gen's facts of the service, already checked with `WORKER_BUILD_FACTS_SCHEMA`.
 * @param settings - the member's parsed `service` block.
 * @param env - the deploy job's environment, where each id is read by the env var `settings` names.
 * @param options - the live Durable Object state, the member key and the environment the queue names are for.
 * @throws RunwayInvalidError naming every unset or malformed id's env var, a missing setting, a queue name over 63
 *         characters, a queue name prefix or store secret name that needs an environment none was given for, a
 *         rendered store secret name that breaks the store's rule, a `perQueue` or Secrets Store entry naming nothing
 *         the service has, or a live Durable Object class the build dropped.
 * @example
 * const blocks = renderWorkerBindings(facts, settings, process.env, { environment: "staging" });
 * blocks.hyperdrive; // [{ binding: "HYPERDRIVE", id: "<id from env>" }]
 */
export function renderWorkerBindings(
  facts: WorkerBuildFacts,
  settings: WorkerServiceSettings,
  env: Readonly<Record<string, string | undefined>>,
  options: RenderWorkerBindingsOptions = {},
): WranglerBindings {
  const member = options.member ?? facts.member;
  const at = (rest: string): string =>
    `targets.cloudflare-workers.members.${member}.service${rest}`;
  const issues: RunwayIssue[] = [];
  // Reads an id by env var name; a problem names the variable and the setting, never the value.
  const idOf = (variable: string, path: string, pattern = ID): string => {
    const value = env[variable] ?? "";
    if (value === "")
      issues.push({ path, message: `Set ${variable} in the deploy job's environment` });
    else if (!pattern.test(value))
      issues.push({ path, message: `${variable} does not hold a valid value for this binding` });
    return value;
  };

  // Hyperdrive: the service database, whose id differs per environment.
  let hyperdrive: WranglerBindings["hyperdrive"];
  if (facts.database !== undefined) {
    if (settings.hyperdrive === undefined)
      issues.push({
        path: at(".hyperdrive.id"),
        message: `the service reads its database through ${facts.database.binding}: name the env var holding the Hyperdrive id`,
      });
    else
      hyperdrive = [
        {
          binding: facts.database.binding,
          id: idOf(settings.hyperdrive.id, at(".hyperdrive.id")),
        },
      ];
  }

  // Queues: every queue gets a producer; a consumed one gets its consumer with limits and a dead letter queue.
  const { deadLetterSuffix, consumer, perQueue } = settings.queues;
  // The prefix only matters when the service has queues; one that cannot render is reported with the rest.
  let namePrefix = "";
  if (facts.queues.length > 0)
    try {
      namePrefix = queueNamePrefixOf(settings.queues.namePrefix, options.environment, member);
    } catch (error) {
      if (!(error instanceof RunwayInvalidError)) throw error;
      issues.push(...error.issues);
    }
  const known = new Set(facts.queues.map((queue) => queue.name));
  for (const name of Object.keys(perQueue))
    if (!known.has(name))
      issues.push({
        path: at(`.queues.perQueue.${name}`),
        message: `the service has no queue ${name} (it has ${[...known].join(", ") || "none"})`,
      });
  const named = (name: string): string => {
    const full = `${namePrefix}${name}`;
    if (full.length > QUEUE_NAME_MAX)
      issues.push({
        path: at(".queues.namePrefix"),
        message: `queue ${full} is longer than ${QUEUE_NAME_MAX} characters`,
      });
    return full;
  };
  const queues: WranglerBindings["queues"] =
    facts.queues.length === 0
      ? undefined
      : {
          producers: facts.queues.map((queue) => ({
            binding: queue.binding,
            queue: named(queue.name),
          })),
          consumers: facts.queues
            .filter((queue) => queue.consume)
            .map((queue) => {
              // A queue's own limit wins where it sets one; an unset (undefined) limit keeps the consumer default,
              // and an explicit `maxConcurrency: null` lifts the default's cap for that queue.
              const own: (typeof perQueue)[string] = perQueue[queue.name] ?? {};
              const maxConcurrency =
                own.maxConcurrency === undefined ? consumer.maxConcurrency : own.maxConcurrency;
              const dead = named(`${queue.name}${deadLetterSuffix}`);
              return {
                queue: named(queue.name),
                max_batch_size: own.maxBatchSize ?? consumer.maxBatchSize,
                max_batch_timeout: own.maxBatchTimeout ?? consumer.maxBatchTimeout,
                max_retries: own.maxRetries ?? consumer.maxRetries,
                ...(maxConcurrency === null ? {} : { max_concurrency: maxConcurrency }),
                retry_delay: own.retryDelay ?? consumer.retryDelay,
                dead_letter_queue: dead,
              };
            }),
        };

  // R2 buckets and KV namespaces: the name or id of each binding the selected drivers read.
  const resource = (
    binding: string,
    variables: Readonly<Record<string, string>>,
    kind: "buckets" | "kv",
  ): string => {
    const variable = variables[binding];
    if (variable === undefined) {
      issues.push({
        path: at(`.${kind}.${binding}`),
        message: `the service binds ${binding}: name the env var holding its ${kind === "buckets" ? "bucket name" : "namespace id"}`,
      });
      return "";
    }
    return idOf(variable, at(`.${kind}.${binding}`), kind === "buckets" ? BUCKET : ID);
  };
  const r2 = facts.buckets.map(({ binding }) => ({
    binding,
    bucket_name: resource(binding, settings.buckets, "buckets"),
  }));
  const kv = facts.kv.map(({ binding }) => ({ binding, id: resource(binding, settings.kv, "kv") }));

  // Durable Objects: one binding per facts row, one migration per class, ordered from the live state.
  let durable: Pick<WranglerBindings, "durable_objects" | "migrations"> = {};
  if (facts.durableObjects.length > 0) {
    try {
      const { migrations } = durableObjectMigrationsOf(
        facts.durableObjects.map((row) => row.className),
        options.live,
        member,
      );
      durable = {
        durable_objects: {
          bindings: facts.durableObjects.map((row) => ({
            name: row.binding,
            class_name: row.className,
          })),
        },
        migrations,
      };
    } catch (error) {
      if (!(error instanceof RunwayInvalidError)) throw error;
      issues.push(...error.issues);
    }
  }

  // Secrets Store: only the secrets the settings move there; each must be a secret the service reads. Each store name is
  // this environment's (its override, then `{environment}` replaced), so production never binds staging's secrets.
  let store: WranglerBindings["secrets_store_secrets"];
  if (settings.secretsStore !== undefined) {
    const storeId = idOf(settings.secretsStore.storeId, at(".secretsStore.storeId"));
    const declared = new Set(facts.secrets);
    for (const binding of Object.keys(settings.secretsStore.secrets))
      if (!declared.has(binding))
        issues.push({
          path: at(`.secretsStore.secrets.${binding}`),
          message: `the service reads no secret ${binding}`,
        });
    try {
      store = secretsStoreNamesOf(settings.secretsStore, options.environment, member).map(
        ({ binding, name }) => ({ binding, store_id: storeId, secret_name: name }),
      );
    } catch (error) {
      if (!(error instanceof RunwayInvalidError)) throw error;
      issues.push(...error.issues);
    }
  }

  if (issues.length > 0) throw new RunwayInvalidError("deploy environment", issues);
  // Unique crons, in the facts' order: one trigger per expression however many actions it runs.
  const crons = [...new Set(facts.crons.map((row) => row.cron))];
  return {
    main: facts.main,
    compatibility_flags: [...facts.compatibilityFlags],
    ...(hyperdrive === undefined ? {} : { hyperdrive }),
    ...(queues === undefined ? {} : { queues }),
    ...(r2.length === 0 ? {} : { r2_buckets: r2 }),
    ...(kv.length === 0 ? {} : { kv_namespaces: kv }),
    ...durable,
    // Always written, empty included: a deploy then clears a trigger the build no longer has.
    triggers: { crons },
    ...(store === undefined || store.length === 0 ? {} : { secrets_store_secrets: store }),
    version_metadata: { binding: facts.versionProof.binding },
    ...(settings.placement === undefined
      ? {}
      : { placement: { region: settings.placement.region } }),
  };
}
