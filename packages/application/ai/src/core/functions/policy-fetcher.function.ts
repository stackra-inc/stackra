/**
 * Stackra file contract:
 * Purpose: `policyFetcher(name, timeoutMs)`, the default fetch function of the page reader and the remote-tool source:
 *          a `typeof fetch` that sends each request through `outboundFetch`, so it has the policy's time limit and
 *          raises the catalogued `request_timed_out` and `upstream_unreachable` instead of a raw network error.
 * Boundary: a pure factory over `@stackra/transport`; it reads no configuration itself, its caller passes the policy's
 *           `timeoutMs` (a setting, never a literal here). One attempt: both callers follow redirects, retry
 *           sessions and report refusals by hand, so a hidden second request would skip their checks. A caller that
 *           injects its own fetch (the service's egress-proxied client) never reaches this.
 * Runtime: isomorphic
 * Governing contract: ADR 0450 (decision 3: the egress bound); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

/**
 * A fetch function bounded by `timeoutMs`.
 *
 * @example
 * const fetcher = policyFetcher("ai.page_reader", policy.timeoutMs);
 * const response = await fetcher("https://example.com/", { method: "GET" });
 */
export function policyFetcher(name: string, timeoutMs: number): typeof fetch {
  const timeout = Duration.parse(`${timeoutMs}ms`);
  return (input, init) => outboundFetch(input, { ...init, name, timeout, attempts: 1 });
}
