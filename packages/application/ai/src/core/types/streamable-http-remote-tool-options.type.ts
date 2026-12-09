/**
 * Stackra file contract:
 * Purpose: `StreamableHttpRemoteToolOptions`, what `StreamableHttpRemoteToolSourceDriver.within` takes beside its
 *          policy: the credentials resolver and the fetch function.
 * Boundary: a type only. Both are optional: no resolver sends no credentials (an open server), and no fetch uses
 *           `outboundFetch` within the policy's `timeoutMs`. The service passes its egress-proxied fetch, which cannot reach private addresses, and a
 *           resolver over the integrations vault.
 * Runtime: isomorphic
 * Governing contract: ADR 0450 (decision 3); wave-3 plan Q14; STA-3540.
 */
import type { RemoteToolCredentials } from "#core/types/remote-tool-credentials.type";

/** The options of the streamable-HTTP remote tool driver. */
export interface StreamableHttpRemoteToolOptions {
  /** The headers that authenticate a call, resolved at call time; none when left out. */
  readonly credentials?: RemoteToolCredentials;

  /** The fetch function; `outboundFetch` within the policy's `timeoutMs` when left out. */
  readonly fetcher?: typeof fetch;
}
