/**
 * Stackra file contract:
 * Purpose: `LEGACY_FORWARDED_CLIENT_HEADER`, the name `FORWARDED_CLIENT_HEADER` had until STA-3968 (`Stackra-Visitor`),
 *          still read for one release so an edge Worker on an older `@stackra/clients` keeps its address verified.
 * Boundary: a constant only; a header name, lower case. It is the visitor-token header's name (`stackra-visitor`) in
 *           another case, which is why it was renamed: the two values overwrote each other in one `Headers`. A service
 *           reads it only when its value has the signed-address form and its HMAC verifies (`resolveCallClient` in
 *           `@stackra/app/server`), never as a visitor token. It goes away in the next minor release.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (amendment of 2026-12-09: anonymous callers are limited by address, STA-3968).
 */
/**
 * The name `FORWARDED_CLIENT_HEADER` had until STA-3968, read for one release only: it equals the visitor-token header
 * (`stackra-visitor`) case-insensitively, so it is read only when its value is a signed address.
 *
 * @deprecated since 2026-12-09 (STA-3968); read `FORWARDED_CLIENT_HEADER`. Removed in the next minor release.
 */
export const LEGACY_FORWARDED_CLIENT_HEADER = "stackra-visitor";
