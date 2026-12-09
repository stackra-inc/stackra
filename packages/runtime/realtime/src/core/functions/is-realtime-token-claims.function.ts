/**
 * Stackra file contract:
 * Purpose: `isRealtimeTokenClaims(value)`, whether a value decoded from a sealed token has the shape of
 *          `RealtimeTokenClaims`: a `channel` or `room` kind, a string id, a finite expiry, a session with a principal,
 *          an optional tenant, subtree path (STA-3980) and realm and a list of permission names, and for a room a
 *          document and `mayEdit`.
 * Boundary: pure; a `RealtimeTokenSeal` driver calls it after the signature matched, so a token sealed by an older or
 *           other build is refused rather than half read. It checks shape, not expiry.
 * Runtime: isomorphic
 * Governing contract: ADR 0225 (decision 1); ADR 0542 (decision 4).
 */
import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";

/** Whether `value` is a non-null object. */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Whether `value` is a verified session as a token carries it. */
function isSession(value: unknown): boolean {
  if (!isObject(value)) return false;
  const { principalId, scopeId, scopePath, realm, permissions } = value;
  return (
    typeof principalId === "string" &&
    principalId !== "" &&
    (scopeId === undefined || typeof scopeId === "string") &&
    (scopePath === undefined || typeof scopePath === "string") &&
    (realm === undefined || typeof realm === "string") &&
    Array.isArray(permissions) &&
    permissions.every((permission) => typeof permission === "string")
  );
}

/**
 * Whether `value` is a token's claims.
 *
 * @example
 * isRealtimeTokenClaims(JSON.parse(payload)); // true for what `RealtimeHub.issueToken` sealed
 */
export function isRealtimeTokenClaims(value: unknown): value is RealtimeTokenClaims {
  if (!isObject(value)) return false;
  const { kind, id, expiresAt, session } = value;
  if (typeof id !== "string" || id === "") return false;
  if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) return false;
  if (!isSession(session)) return false;
  if (kind === "channel") return true;
  return (
    kind === "room" &&
    typeof value["document"] === "string" &&
    value["document"] !== "" &&
    typeof value["mayEdit"] === "boolean"
  );
}
