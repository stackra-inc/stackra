/**
 * Stackra file contract:
 * Purpose: `RefusedWorkerDriver`, one driver a Worker cannot load (`isWorkerLoadable` refuses its entry): its name and the
 *          entry its class is imported from, as a `worker_driver_not_loadable` refusal names it.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5).
 */
/** One driver the Worker cannot load: its name and the entry it is imported from. */
export interface RefusedWorkerDriver {
  /** The driver name (`zitadel`). */
  readonly name: string;
  /** The entry the driver class comes from (`@stackra/identity/node`). */
  readonly from: string;
}
