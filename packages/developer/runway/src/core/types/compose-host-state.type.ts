/**
 * Stackra file contract:
 * Purpose: `ComposeHostState`, what a `ComposeHost` knows of one stack (STA-3856 gap G1): the revision running now,
 *          and the good revisions in the order they went live, oldest first, the last being `current`.
 * Boundary: type only; revisions are hashes, never a value.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */

/** One stack's revisions on its host. */
export type ComposeHostState = {
  /** The revision running now, or `null` before the first good apply. */
  readonly current: string | null;
  /** The good revisions, oldest first; a rollback steps back along it. */
  readonly history: readonly string[];
};
