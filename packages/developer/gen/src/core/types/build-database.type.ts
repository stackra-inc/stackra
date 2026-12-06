/**
 * Stackra file contract:
 * Purpose: `BuildDatabase`, one database a build folder's code declares, with its service and migrations folder.
 * Boundary: type only; names and relative paths, never a value. Part of the build facts (`BuildFolderFacts`).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0173 (names only); loop 1 plan, step 10.
 */

/** One database the group's code declares. */
export interface BuildDatabase {
  /** The engine's database name (`channels`); also the Postgres database Runway creates. */
  readonly name: string;
  /** The service whose code declares it. */
  readonly service: string;
  /** Its migrations folder, relative to the build folder (`services/channels/migrations`), when it has one. */
  readonly migrations?: string;
}
