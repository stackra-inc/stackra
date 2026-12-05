/**
 * Stackra file contract:
 * Purpose: `BuildCron`, one cron job a build folder's code declares, with its service.
 * Boundary: type only; names and relative paths, never a value. Part of the build facts (`BuildFolderFacts`).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0173 (names only); loop 1 plan, step 10.
 */

/** One cron job the code declares. */
export interface BuildCron {
  /** The job's name (`catalogue-publish-tick`). */
  readonly name: string;
  /** The service whose code declares it. */
  readonly service: string;
}
