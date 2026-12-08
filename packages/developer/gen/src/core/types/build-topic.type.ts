/**
 * Stackra file contract:
 * Purpose: `BuildTopic`, one topic a build folder's code declares, with the subscriptions to it.
 * Boundary: type only; names and relative paths, never a value. Part of the build facts (`BuildFolderFacts`).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0173 (names only); loop 1 plan, step 10.
 */

/** One topic and the subscriptions to it. */
export interface BuildTopic {
  /** The topic's name (`catalogue-event-item-published-v1`). */
  readonly name: string;
  /** Each subscription's name, sorted. */
  readonly subscriptions: readonly string[];
}
