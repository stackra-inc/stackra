/**
 * Stackra file contract:
 * Purpose: `LockConformanceCase`, one rule of the `LockDriver` port as a runnable case of the conformance suite.
 * Boundary: a type only, in the `./testing` entry. A case returns the rules missed instead of throwing; a throw is
 *           still caught by the runner and counted as a miss.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { LockConformanceContext } from "#testing/types/lock-conformance-context.type";

/** One runnable rule. */
export interface LockConformanceCase {
  /** Stable id, `lock.<rule>`. */
  readonly id: string;

  /** Runs the rule and returns what the driver missed. */
  readonly run: (context: LockConformanceContext) => Promise<string[]>;
}
