/**
 * Stackra file contract:
 * Purpose: `egressTransport(policy, runtime)`, the egress guard as a terminal transport: a function from a standard
 *          `Request` to a `Response`, the shape @stackra/transport's `Transport` names, so the shared outbound-call
 *          function (`outboundFetch(url, { fetch: egressTransport(policy) })`, STA-3923) and `createTransport` send
 *          through the guard while they keep the timeout, the caller's signal and the safe retries.
 * Boundary: a thin adapter over `egressFetch`; it checks every attempt and every redirect hop again, so a retry
 *           cannot reach an address the first attempt was refused for. It holds no state.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 3); ADR 0260 (amendment 2026-12-09: the shared outbound function).
 */
import { egressFetch } from "#core/functions/egress-fetch.function";
import type { EgressPolicy } from "#core/types/egress-policy.type";
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/**
 * A transport that sends every request within `policy`.
 *
 * @example
 * const response = await outboundFetch(endpoint, { name: "webhooks.send", fetch: egressTransport({}) });
 */
export function egressTransport(
  policy: EgressPolicy = {},
  runtime?: EgressRuntime,
): (request: Request) => Promise<Response> {
  return (request) =>
    egressFetch(request, { egress: policy, ...(runtime === undefined ? {} : { runtime }) });
}
