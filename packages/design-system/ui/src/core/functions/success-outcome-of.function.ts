/**
 * Stackra file contract:
 * Purpose: `successOutcomeOf(counts, failures)`, how a finished step went: done when nothing failed, partial when
 *          some records failed and some were created or updated, failed when nothing went through.
 * Boundary: pure; a failure listed in `failures` counts even when `counts.failed` is left out, so a step that lists
 *           its failures can never close itself.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: a step with failures never closes itself).
 */
import type { SuccessCounts } from "#contracts/types/success-counts.type";
import type { SuccessFailure } from "#contracts/types/success-failure.type";
import type { SuccessOutcome } from "#core/types/success-outcome.type";

/**
 * The outcome of a finished step.
 *
 * @param counts - what the step counted, if anything.
 * @param failures - the failures it lists, if any.
 * @returns `done`, `partial` or `failed`.
 * @example
 * successOutcomeOf({ created: 12 }); // "done"
 * successOutcomeOf({ created: 10, failed: 2 }); // "partial"
 * successOutcomeOf({ failed: 3 }); // "failed"
 */
export function successOutcomeOf(
  counts: SuccessCounts | undefined,
  failures?: readonly SuccessFailure[] | undefined,
): SuccessOutcome {
  const failed = Math.max(counts?.failed ?? 0, failures?.length ?? 0);
  if (failed <= 0) return "done";
  return (counts?.created ?? 0) + (counts?.updated ?? 0) > 0 ? "partial" : "failed";
}
