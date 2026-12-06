/**
 * Stackra file contract:
 * Purpose: `CacheConformanceCase`, one rule of the `Cache` port as a runnable case of the conformance suite.
 * Boundary: a type only, in the `./testing` entry. A case returns the rules missed instead of throwing; a throw is still
 *           caught by the runner and counted as a miss.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { CacheConformanceContext } from "#testing/types/cache-conformance-context.type";

/** One runnable rule. */
export interface CacheConformanceCase {
  /** Stable id, `cache.<rule>`. */
  readonly id: string;

  /** Runs the rule and returns what the cache missed. */
  readonly run: (context: CacheConformanceContext) => Promise<string[]>;
}
