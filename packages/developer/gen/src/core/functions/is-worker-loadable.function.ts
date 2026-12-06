/**
 * Stackra file contract:
 * Purpose: `isWorkerLoadable`, whether a Workers entry may load a driver candidate: a candidate from `.`, `/contracts`
 *          or `/worker` always; one from `/node` only when its manifest class lists `worker` in `runtimes`
 *          (`DriverOptions.runtimes`); one from a client entry (`/react`, `/native`, `/desktop`, `/browser`) or
 *          `/server` never.
 * Boundary: pure. The engine wiring keeps `isLoadable`; this rule applies to the Workers wiring only, so the engine
 *           output does not change (ADR 0542 decision 5).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5); ADR 0294 (decision 26: the driver registry).
 */

/**
 * Whether a candidate from `from` whose manifest class lists `runtimes` may load in a Worker.
 *
 * @throws Error always, until lane `router` (STA-3397) fills it.
 * @example
 * isWorkerLoadable("@stackra/queue/worker", undefined); // true
 * isWorkerLoadable("@stackra/queue/node", ["node", "worker"]); // true
 * isWorkerLoadable("@stackra/cache/node", undefined); // false
 */
export function isWorkerLoadable(_from: string, _runtimes: readonly string[] | undefined): boolean {
  throw new Error("not implemented in contract: isWorkerLoadable (STA-3397, lane router)");
}
