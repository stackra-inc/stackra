/**
 * Stackra file contract:
 * Purpose: `SCOPE_RESPONSE_HEADER`, the response header that names the scope a served call ran in (`Stackra-Scope`,
 *          its scope path), so a client sees where a call acted: the scope it asked for in `X-Scope-Path`, its token's,
 *          or its one granted scope (STA-3274, security review R1).
 * Boundary: a constant only. `serveGuardedCall` sets it on a successful answer of a call that resolved a scope, never
 *           on a refusal and never for an anonymous visitor, an API key or a raw controller; a typed endpoint cannot
 *           send it, since Encore sends only the headers its answer type declares. Its value is the path the scope
 *           step resolved inside the caller's grants, never anything the client sent.
 * Runtime: node
 * Governing contract: ADR 0327 (note of 2026-12-05: a requested scope is served or refused, never moved); STA-3274.
 */

/**
 * The header's name.
 *
 * @example
 * response.headers.get(SCOPE_RESPONSE_HEADER); // "platform.acme.riyadh"
 */
export const SCOPE_RESPONSE_HEADER = "Stackra-Scope";
