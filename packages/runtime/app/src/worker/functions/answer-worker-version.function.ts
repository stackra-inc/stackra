/**
 * Stackra file contract:
 * Purpose: `answerWorkerVersion(env, binding)`, the answer of a Worker's version route: `{ version }` from
 *          `workerVersionOf` (`null` when it is not bound), never cached. A Workers service and a one-Worker app bundle
 *          answer the route with it, so a deploy's version proof reads one shape.
 * Boundary: builds the response only; reads the one binding.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1 and 9, amendment of 2026-12-08); STA-3622.
 */
import { workerVersionOf } from "#worker/functions/worker-version-of.function";

/**
 * Answers the version route.
 *
 * @param env - the Worker's raw bindings.
 * @param binding - the name of the version metadata binding.
 * @returns a 200 JSON answer `{ version }` with `cache-control: no-store`.
 * @example
 * await answerWorkerVersion({}, "CF_VERSION_METADATA").json(); // { version: null }
 */
export function answerWorkerVersion(
  env: Readonly<Record<string, unknown>>,
  binding: string,
): Response {
  return Response.json(
    { version: workerVersionOf(env, binding) ?? null },
    { headers: { "cache-control": "no-store" } },
  );
}
