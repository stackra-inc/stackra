/**
 * Stackra file contract:
 * Purpose: `atLeast(status, stage)`, whether a status is a stage or a later one in `SPEC_STATUS_WORDS` order.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { SPEC_STATUS_WORDS } from "#core/constants/spec-status-words.constant";

/**
 * True when `status` is `stage` or later.
 *
 * @param status - a status word.
 * @param stage - the stage to compare with.
 * @example
 * atLeast("tasked", "planned"); // true
 */
export function atLeast(status: string, stage: string): boolean {
  return SPEC_STATUS_WORDS.indexOf(status) >= SPEC_STATUS_WORDS.indexOf(stage);
}
