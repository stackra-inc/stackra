/**
 * Stackra file contract:
 * Purpose: `FORWARDED_CLIENT_HEADER`, the request header an edge Worker puts the visitor's network address in, signed,
 *          when it calls a product's API on the visitor's behalf (`forwardedFacts` in `@stackra/clients/worker`).
 * Boundary: constants only; header names, lower case. The value is `<address>;<unix seconds>;<base64url HMAC-SHA256 of
 *           "<address>;<unix seconds>">` under one of the services' edge signing keys. A service trusts the address
 *           only after the signature and its age verify (`resolveCallClient` in `@stackra/app/server`); a raw copy a
 *           client sends counts for nothing. Its old name is `LEGACY_FORWARDED_CLIENT_HEADER`.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (amendment of 2026-12-09: anonymous callers are limited by address, STA-3968); ADR 0437
 *                     (decision 4: the edge signing keys).
 */

/** The signed visitor address an edge Worker forwards (`<address>;<unix seconds>;<signature>`). */
export const FORWARDED_CLIENT_HEADER = "stackra-forwarded-client";
