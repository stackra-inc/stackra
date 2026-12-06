/**
 * Stackra file contract:
 * Purpose: `CacheConformanceContext`, what one case of the cache conformance suite works with: the fresh cache under
 *          test, a way to move the namespace its next call reads, and a way to move its clock forward.
 * Boundary: a type only, in the `./testing` entry, internal to the suite.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { Cache } from "#contracts/index";

/** What a case works with. */
export interface CacheConformanceContext {
  /** The cache under test, over an empty store. */
  readonly cache: Cache;

  /** Moves the namespace of the next calls to `name` (unique to the run), or to the shared namespace for `""`. */
  readonly use: (name: string) => void;

  /** Moves the cache's clock `milliseconds` forward. */
  readonly advance: (milliseconds: number) => void;
}
