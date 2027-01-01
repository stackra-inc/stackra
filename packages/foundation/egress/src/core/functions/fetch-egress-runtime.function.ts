/**
 * Stackra file contract:
 * Purpose: `fetchEgressRuntime(name, resolve)`, the egress runtime over the platform's `fetch`: the Workers runtime
 *          (with a DNS-over-HTTPS resolver) and the browser and Hermes runtime (with none).
 * Boundary: `fetch` cannot be told which address to connect to, so the address the guard checked is not pinned: the
 *           platform resolves the name again when it connects. On Workers that gap is closed by Cloudflare's egress,
 *           which does not route to private, loopback or link-local ranges or to the account's own network, and the
 *           resolver check still refuses a name that already points at the floor; the package README states the
 *           limit. Redirects are never followed here (`redirect: "manual"`); `egressFetch` follows them.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 4).
 */
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/**
 * An egress runtime that sends with the platform's `fetch`.
 *
 * @example
 * const workers = fetchEgressRuntime("workers", dohResolver());
 */
export function fetchEgressRuntime(
  name: string,
  resolve?: EgressRuntime["resolve"],
): EgressRuntime {
  return {
    name,
    ...(resolve === undefined ? {} : { resolve }),
    // The global is read per call, so a fetch a host or a test puts in place later still applies.
    connect: (request) => globalThis.fetch(new Request(request, { redirect: "manual" })),
  };
}
