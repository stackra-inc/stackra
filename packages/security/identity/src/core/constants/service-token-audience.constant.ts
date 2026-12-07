/**
 * Stackra file contract:
 * Purpose: `SERVICE_TOKEN_AUDIENCE`, the form of a service token audience: a ZITADEL project id, the only audience a
 *          token request's scope may name.
 * Boundary: a pattern only; both `ServiceTokens` drivers refuse any other audience before a request, so nothing can be
 *           added to the scope (no space, no `:`).
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); STA-2558; STA-3567.
 */

/** A ZITADEL project id: letters, digits, `_` and `-` only. */
export const SERVICE_TOKEN_AUDIENCE = /^[A-Za-z0-9_-]+$/;
