/**
 * Stackra file contract:
 * Purpose: `connectionOutcome(state)`, the `store_connection` check: passes when the scope's store connection exists
 *          and its own check passed.
 * Boundary: pure; the probe (`StoreConnectionProbe`) gives the state.
 * Runtime: isomorphic
 * Governing contract: STA-3666; STA-3735 ("the connection works").
 */
import type { CheckOutcome } from "#contracts/types/check-outcome.type";
import type { StoreConnectionState } from "#contracts/types/store-connection-state.type";
import { CHECK_MESSAGES } from "#core/constants/check-messages.constant";

/**
 * Missing and failing are told apart, so the member knows whether to invite or to fix.
 *
 * @example
 * connectionOutcome({ connected: true, working: true, teamId: "T1", accountName: null }).passed; // true
 */
export function connectionOutcome(state: StoreConnectionState): CheckOutcome {
  if (!state.connected) {
    return {
      passed: false,
      code: "connection_missing",
      message: CHECK_MESSAGES["connection_missing"] ?? null,
    };
  }
  if (!state.working) {
    return {
      passed: false,
      code: "connection_failing",
      message: CHECK_MESSAGES["connection_failing"] ?? null,
    };
  }
  return { passed: true, code: "connection_ok", message: null };
}
