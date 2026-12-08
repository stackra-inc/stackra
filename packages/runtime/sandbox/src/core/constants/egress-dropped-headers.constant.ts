/**
 * Stackra file contract:
 * Purpose: `EGRESS_DROPPED_HEADERS`, the request headers the egress gateway never forwards from a sandbox: the
 *          hop-by-hop headers (RFC 9110 section 7.6.1), the proxy's own credentials, `host` (the URL decides it) and
 *          `content-length` (the gateway's HTTP client sets it).
 * Boundary: data only, lower-case names.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4); RFC 9110 (section 7.6.1).
 */

/** The request headers the gateway drops from a sandbox's request before it forwards it. */
export const EGRESS_DROPPED_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);
