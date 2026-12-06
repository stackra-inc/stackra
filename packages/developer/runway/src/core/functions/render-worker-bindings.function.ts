/**
 * Stackra file contract:
 * Purpose: `renderWorkerBindings`, the wrangler binding blocks of a generated Workers service for one environment: from
 *          gen's `WorkerBuildFacts` and the member's `WorkerServiceSettings`, with each id read from the job environment
 *          by the env var the settings name. Queues get their `namePrefix`, consumer limits (all, then per queue) and
 *          dead letter queue; Durable Objects get one `new_sqlite_classes` migration tag per class, named by the class
 *          so the tags are stable and a deploy can compare them with the live ones; crons and the version metadata
 *          binding come from the facts; the Secrets Store block only for the secrets the settings move there.
 * Boundary: pure: `env` is passed in, nothing is read from the process. An unset or malformed id refuses with a
 *           `RunwayInvalidError` naming the env var, never a value. The blocks never clash with `renderWranglerConfig`'s
 *           operational keys, so both render into one file.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2, 3 and 4); ADR 0519 (amended by 0542).
 */
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";
import type { WranglerBindings } from "#core/types/wrangler-bindings.type";

/**
 * The binding blocks of `facts` under `settings` in an environment whose values are `env`.
 *
 * @throws Error always, until lane `runway` (STA-3397) fills it.
 * @example
 * const blocks = renderWorkerBindings(facts, settings, process.env);
 */
export function renderWorkerBindings(
  _facts: WorkerBuildFacts,
  _settings: WorkerServiceSettings,
  _env: Readonly<Record<string, string | undefined>>,
): WranglerBindings {
  throw new Error("not implemented in contract: renderWorkerBindings (STA-3397, lane runway)");
}
