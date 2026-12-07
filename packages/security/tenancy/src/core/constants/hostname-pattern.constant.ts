/**
 * Stackra file contract:
 * Purpose: `HOSTNAME_PATTERN`, a fully qualified, lower-case host name of two or more DNS labels (`shop.acme.example`),
 *          the shape a scope's custom hostname must have before any Cloudflare call is described (STA-3549).
 * Boundary: internal; not exported from an entry. Labels of 1 to 63 letters, digits and inner hyphens; the caller also
 *           checks the 253-character limit. Lower case only: a host name is stored and compared lower-cased.
 * Runtime: isomorphic
 * Governing contract: RFC 1123 (host names); ADR 0276 (decision 4); STA-3549.
 */

/** A lower-case host name of two or more labels. */
export const HOSTNAME_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
