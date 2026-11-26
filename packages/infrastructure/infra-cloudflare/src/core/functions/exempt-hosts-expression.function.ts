/**
 * Stackra file contract:
 * Purpose: `exemptHostsExpression(edge)`, the Cloudflare rule expression that matches the requests to
 *          `edge.rateLimit.exemptHosts` (STA-1919), or null when the runway exempts no host.
 * Boundary: pure; `zoneEdge` puts it on a custom rule (`http_request_firewall_custom`) that skips the `http_ratelimit`
 *           phase. The coarse per-IP rule itself keeps `true`: a Free zone's rate-limiting rule may test only the path
 *           and the verified-bot flag, never `http.host`, while a custom rule takes `http.host` on every plan. The host
 *           names were checked by `EDGE_SCHEMA` (lower-case DNS names), so they are quoted as they are.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (decision 2: limits enforced at the edge and in the pipeline); STA-1919.
 */
import type { EdgePolicy } from "#core/types/edge-policy.type";

/**
 * The expression of the requests the coarse per-IP limit leaves out: `http.host in {...}` (sorted, once each), or
 * null when the runway exempts no host.
 *
 * @param edge - the parsed edge policy.
 * @example
 * exemptHostsExpression(edge); // null
 * exemptHostsExpression(withExempt); // 'http.host in {"npm.stackra.figentra.com"}'
 */
export function exemptHostsExpression(edge: EdgePolicy): string | null {
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  const hosts = [...new Set(edge.rateLimit.exemptHosts ?? [])].sort();
  if (hosts.length === 0) return null;
  return `http.host in {${hosts.map((host) => `"${host}"`).join(" ")}}`;
}
