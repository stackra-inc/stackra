/**
 * Stackra file contract:
 * Purpose: `WORKER_FILES`, where gen writes a Workers service's files: the entry module, the route table, the facts
 *          file Runway reads, and the Workers variants of the wiring (worker-loadable candidates only) and of the boot.
 * Boundary: data only. All of them sit under the gitignored `.stackra/` (ADR 0091 as amended by ADR 0542), beside the
 *           engine output, so a service carries both targets and Runway picks one per environment. The wiring and boot
 *           sit in `.stackra/gen/`, so the entry imports them as `#stackra/wiring.worker` and `#stackra/boot.worker`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1 and 5); ADR 0091.
 */

/** The Workers output paths, relative to the member root. */
export const WORKER_FILES = {
  entry: ".stackra/entry/worker.ts",
  routes: ".stackra/worker/routes.ts",
  facts: ".stackra/worker/stackra-worker.json",
  wiring: ".stackra/gen/wiring.worker.ts",
  boot: ".stackra/gen/boot.worker.ts",
} as const;
