/**
 * Stackra file contract:
 * Purpose: `APPLE_TEAM_TYPES`, the values `EXPO_APPLE_TEAM_TYPE` takes (eas-cli's Apple team types), which
 *          `mobile.<app>.eas.appleTeamType` must hold.
 * Boundary: a constant only.
 * Runtime: isomorphic
 * Governing contract: STA-3701.
 */

/** The Apple team types eas-cli accepts. */
export const APPLE_TEAM_TYPES: readonly string[] = Object.freeze([
  "COMPANY_OR_ORGANIZATION",
  "INDIVIDUAL",
  "IN_HOUSE",
]);
