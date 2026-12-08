/**
 * Stackra file contract:
 * Purpose: `emitWorkerFacts`, `.stackra/worker/stackra-worker.json`: the `WorkerBuildFacts` Runway renders the wrangler
 *          bindings from (queues from `workerQueuesOf`, crons from `workerCronsOf`, Durable Objects from
 *          `workerDurableObjectsOf`, the Hyperdrive database, the R2 buckets and the KV namespaces from the selected
 *          drivers' binding config fields (`workerResourceBindingsOf`), secrets from the `@Secret` names of the
 *          manifest's `env` rows and the secrets the selected Workers-only drivers read (`workerOnlyDriverSecrets`: the
 *          `secret` KeyProvider's root key, ADR 0188 amendment of 2026-12-08), the probe and version names from
 *          `ir.workers`), with the entry module and the `nodejs_compat` flag the bundle needs, and the HTTP
 *          routes of its route table (`routes`: method, path, endpoint key, anonymous), which the product's API gateway
 *          routes by (STA-3827).
 * Boundary: pure; JSON with every object's keys sorted and a trailing newline so the file is stable across runs. Names
 *           only, never ids or values: Runway turns each into a wrangler block with its id from the job environment.
 *           The migrations folder is the compiled `.stackra/migrations` the engine target ships too, run by Runway
 *           over a direct connection before the rollout (never through Hyperdrive). Runway validates the file with its
 *           strict mirror (`WORKER_BUILD_FACTS_SCHEMA`); the shared fixture `worker-facts.json` holds the two equal.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2; amendment of 2026-12-09); ADR 0519 (amended by 0542); ADR 0173 (secrets by
 *                     name); STA-3827.
 */
import type { StackraManifest } from "@stackra/contracts";

import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { encoreAdapterTargets } from "#core/functions/encore-adapter-targets.function";
import { envOf } from "#core/functions/env-of.function";
import { workerCronsOf } from "#core/functions/worker-crons-of.function";
import { workerDurableObjectsOf } from "#core/functions/worker-durable-objects-of.function";
import { workerQueuesOf } from "#core/functions/worker-queues-of.function";
import { workerOnlyDriverSecrets } from "#core/functions/worker-only-driver-secrets.function";
import { workerResourceBindingsOf } from "#core/functions/worker-resource-bindings-of.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** The compatibility flags every Workers service needs: AsyncLocalStorage and the Node built-ins workerd provides. */
const COMPATIBILITY_FLAGS = ["nodejs_compat"] as const;

/** Where the compiled migrations sit, relative to the member root (the folder the engine target ships too). */
const MIGRATIONS = ".stackra/migrations";

/** `value` with every object's keys sorted, arrays kept in order, so `JSON.stringify` is stable. */
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.keys(value)
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array Object.keys built here; toSorted is ES2023 and the base lib is ES2022
      .sort()
      .map((key) => [key, sorted((value as Record<string, unknown>)[key])]),
  );
}

/**
 * The HTTP routes of `ir`, from the same rows its Workers route table is written from (`encoreAdapterTargets`): each
 * action or query with its upper-case method, path, key and anonymous flag, then each controller under `*`, anonymous
 * as its table row is (a controller authenticates for itself).
 *
 * @example
 * routesOf(ir, manifest)[0]; // { method: "POST", path: "/app/notes", endpoint: "notes.note.create@1", anonymous: false }
 */
function routesOf(ir: MemberIR, manifest: StackraManifest): WorkerBuildFacts["routes"] {
  const targets = encoreAdapterTargets(ir, manifest);
  return [
    ...targets.actions.map(({ entry, key, method, path }) => ({
      method: method.toUpperCase(),
      path,
      endpoint: key,
      anonymous: entry["anonymous"] === true,
    })),
    ...targets.controllers.map(({ name, path }) => ({
      method: "*",
      path,
      endpoint: name,
      anonymous: true,
    })),
  ];
}

/**
 * The facts of `ir`, or `undefined` without a Workers target.
 *
 * @param ir - the member read by discovery, with its Workers target.
 * @param manifest - the manifest built from `ir`.
 * @example
 * workerFactsOf(ir, manifest)?.compatibilityFlags; // ["nodejs_compat"]
 */
function workerFactsOf(ir: MemberIR, manifest: StackraManifest): WorkerBuildFacts | undefined {
  if (ir.workers === undefined || ir.layout !== "service") return undefined;
  const resources = workerResourceBindingsOf(ir);
  const database = resources.find(({ row }) => row.facts === "database");
  const secrets = new Set<string>();
  for (const row of envOf(ir))
    if (row["kind"] === "secret" && typeof row["name"] === "string") secrets.add(row["name"]);
  // a Workers-only driver's secret (the secret KeyProvider's root key) is a secret the service reads too
  for (const name of workerOnlyDriverSecrets(ir)) secrets.add(name);
  return {
    version: 1,
    member: ir.member,
    main: WORKER_FILES.entry,
    compatibilityFlags: [...COMPATIBILITY_FLAGS],
    queues: workerQueuesOf(ir, manifest),
    crons: workerCronsOf(ir, manifest),
    durableObjects: workerDurableObjectsOf(ir),
    ...(database === undefined
      ? {}
      : { database: { binding: database.binding, migrations: MIGRATIONS } }),
    buckets: resources
      .filter(({ row }) => row.facts === "buckets")
      .map(({ binding }) => ({ binding })),
    kv: resources.filter(({ row }) => row.facts === "kv").map(({ binding }) => ({ binding })),
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array spread here; toSorted is ES2023 and the base lib is ES2022
    secrets: [...secrets].sort(),
    routes: routesOf(ir, manifest),
    probes: { health: ir.workers.probes.health, ready: ir.workers.probes.ready },
    versionProof: {
      binding: ir.workers.version.binding,
      header: ir.workers.version.header,
      route: ir.workers.version.route,
    },
  };
}

/**
 * The facts file of `ir`, or `undefined` without a Workers target.
 *
 * @param ir - the member read by discovery, with its Workers target.
 * @param manifest - the manifest built from `ir`.
 * @example
 * emitWorkerFacts(ir, manifest)?.path; // ".stackra/worker/stackra-worker.json"
 */
export function emitWorkerFacts(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  const facts = workerFactsOf(ir, manifest);
  if (facts === undefined) return undefined;
  return { path: WORKER_FILES.facts, content: `${JSON.stringify(sorted(facts), null, 2)}\n` };
}
