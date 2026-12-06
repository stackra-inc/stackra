/**
 * Stackra file contract:
 * Purpose: `WORKER_FILES`, where gen writes a Workers service's files: the entry module, the route table and the facts
 *          file Runway reads.
 * Boundary: data only. All three sit under the gitignored `.stackra/` (ADR 0091 as amended by ADR 0542), beside the
 *           engine output, so a service carries both targets and Runway picks one per environment.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 1); ADR 0091.
 */

/** The Workers output paths, relative to the member root. */
export const WORKER_FILES = {
  entry: ".stackra/entry/worker.ts",
  routes: ".stackra/worker/routes.ts",
  facts: ".stackra/worker/stackra-worker.json",
} as const;
