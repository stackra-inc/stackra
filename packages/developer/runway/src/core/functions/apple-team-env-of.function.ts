/**
 * Stackra file contract:
 * Purpose: `appleTeamEnvOf(app)`, the `EXPO_APPLE_TEAM_ID` and `EXPO_APPLE_TEAM_TYPE` an EAS build or submit of one
 *          mobile app runs with, from its non-secret config in the root runway: `identity.ios.team` and
 *          `eas.appleTeamType` (STA-3701). Without them EAS signs with a stale profile after a capability change.
 * Boundary: pure; ids only. A missing or invalid value gives no variable; the preflight (`easPreflight`) names it.
 * Runtime: isomorphic
 * Governing contract: STA-3701.
 */
import { APPLE_TEAM_TYPES } from "#core/constants/apple-team-types.constant";

/** An Apple team id: ten upper-case letters and digits. */
const TEAM_ID = /^[A-Z0-9]{10}$/;

/** `block[key]` when `block` is an object. */
function fieldOf(block: unknown, key: string): unknown {
  return typeof block === "object" && block !== null
    ? (block as Record<string, unknown>)[key]
    : undefined;
}

/**
 * The Apple team variables of one app, only those that are set and valid.
 *
 * @param app - the app's block of the root runway's `mobile` (`mobile.staff`), as read.
 * @example
 * appleTeamEnvOf({ identity: { ios: { team: "ABCDE12345" } }, eas: { appleTeamType: "COMPANY_OR_ORGANIZATION" } });
 * // { EXPO_APPLE_TEAM_ID: "ABCDE12345", EXPO_APPLE_TEAM_TYPE: "COMPANY_OR_ORGANIZATION" }
 */
export function appleTeamEnvOf(app: unknown): Record<string, string> {
  const team = fieldOf(fieldOf(fieldOf(app, "identity"), "ios"), "team");
  const type = fieldOf(fieldOf(app, "eas"), "appleTeamType");
  return {
    ...(typeof team === "string" && TEAM_ID.test(team) ? { EXPO_APPLE_TEAM_ID: team } : {}),
    ...(typeof type === "string" && APPLE_TEAM_TYPES.includes(type)
      ? { EXPO_APPLE_TEAM_TYPE: type }
      : {}),
  };
}
