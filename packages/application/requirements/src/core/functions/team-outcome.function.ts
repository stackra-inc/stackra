/**
 * Stackra file contract:
 * Purpose: `teamOutcome(state, platformTeamIds)`, the `team_not_platform` check: passes when the working connection
 *          reaches a team that is not one of the platform's own.
 * Boundary: pure. The platform's team ids are a setting (`RequirementsSettings.platformTeamIds`, from the root runway's
 *           Apple team), never code; ids compare without case. A connection that is not working, or whose team is
 *           unknown, fails.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decisions 1 and 6: "the connected Apple team is not Figentra's team").
 */
import type { CheckOutcome } from "#contracts/types/check-outcome.type";
import type { StoreConnectionState } from "#contracts/types/store-connection-state.type";
import { CHECK_MESSAGES } from "#core/constants/check-messages.constant";
import { connectionOutcome } from "#core/functions/connection-outcome.function";

/**
 * Fails closed on anything unknown.
 *
 * @example
 * teamOutcome(state, ["FIGENTRA01"]).code; // "team_is_platform" when the connection reaches FIGENTRA01
 */
export function teamOutcome(
  state: StoreConnectionState,
  platformTeamIds: readonly string[],
): CheckOutcome {
  const connection = connectionOutcome(state);
  if (!connection.passed) return connection;
  if (state.teamId === null || state.teamId.trim() === "") {
    return { passed: false, code: "team_unknown", message: CHECK_MESSAGES["team_unknown"] ?? null };
  }
  const team = state.teamId.trim().toUpperCase();
  if (platformTeamIds.some((id) => id.trim().toUpperCase() === team)) {
    return {
      passed: false,
      code: "team_is_platform",
      message: CHECK_MESSAGES["team_is_platform"] ?? null,
    };
  }
  return { passed: true, code: "team_ok", message: null };
}
