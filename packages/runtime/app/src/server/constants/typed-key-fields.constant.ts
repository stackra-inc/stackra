/**
 * Stackra file contract:
 * Purpose: `TYPED_KEY_FIELDS`, the auth-data fields that mark a typed Encore call's credential as an API key, or as one
 *          carrying scopes or a sandbox flag: `call` (Stackra's `CallAuthData` of a key), `credential`, `scopes` and
 *          `sandbox`. `serveTypedCall` refuses a call whose auth data holds any of them, or a host's own
 *          `encore.endpoints.actor.keyFields`, since a typed endpoint cannot carry a key's scopes or sandbox (STA-2934).
 * Boundary: names only; a field counts when it is present and neither `undefined` nor `null`.
 * Runtime: node
 * Governing contract: ADR 0237 (STA-2934 note: typed mode fails closed on an API key); ADR 0098; ADR 0209.
 */

/** The auth-data fields that always mark a key credential on a typed call. */
export const TYPED_KEY_FIELDS: readonly string[] = Object.freeze([
  "call",
  "credential",
  "scopes",
  "sandbox",
]);
