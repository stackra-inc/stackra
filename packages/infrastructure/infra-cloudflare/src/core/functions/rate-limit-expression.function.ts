/**
 * Stackra file contract:
 * Purpose: `rateLimitExpression(edge)`, the Cloudflare rule expression the coarse per-IP limit matches: every request,
 *          or every request but those to `edge.rateLimit.exemptHosts` (STA-1919).
 * Boundary: pure; `zoneEdge` puts it on the zone's `http_ratelimit` rule. The host names were checked by `EDGE_SCHEMA`
 *           (lower-case DNS names), so they are quoted as they are.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (decision 2: limits enforced at the edge and in the pipeline); STA-1919.
 */
import type { EdgePolicy } from "#core/types/edge-policy.type";

/**
 * The expression of the coarse per-IP rule: `true`, or `not (http.host in {...})` when the runway exempts hosts. A
 * Free zone holds one rate-limiting rule, so a host that must not share the coarse limit is left out of that one rule
 * rather than given a rule of its own.
 *
 * @param edge - the parsed edge policy.
 * @example
 * rateLimitExpression(edge); // "true"
 * rateLimitExpression(withExempt); // 'not (http.host in {"npm.stackra.figentra.com"})'
 */
export function rateLimitExpression(edge: EdgePolicy): string {
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  const hosts = [...new Set(edge.rateLimit.exemptHosts ?? [])].sort();
  if (hosts.length === 0) return "true";
  return `not (http.host in {${hosts.map((host) => `"${host}"`).join(" ")}})`;
}
