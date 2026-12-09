/**
 * Stackra file contract:
 * Purpose: `StreamableHttpRemoteToolOptions`, what `StreamableHttpRemoteToolSourceDriver.within` takes beside its
 *          policy: the credentials resolver and the fetch function.
 * Boundary: a type only. Both are optional: no resolver sends no credentials (an open server), and no fetch uses
 *           `egressFetch` of `@stackra/egress` within the policy (ADR 0546). The service may pass its egress-proxied
 *           fetch and a resolver over the integrations vault; the driver's egress guard check runs first either way.
 * Runtime: isomorphic
 * Governing contract: ADR 0450 (decision 3); wave-3 plan Q14; STA-3540.
 */
import type { RemoteToolCredentials } from "#core/types/remote-tool-credentials.type";

/** The options of the streamable-HTTP remote tool driver. */
export interface StreamableHttpRemoteToolOptions {
  /** The headers that authenticate a call, resolved at call time; none when left out. */
  readonly credentials?: RemoteToolCredentials;

  /** The fetch function; `egressFetch` within the policy when left out. */
  readonly fetcher?: typeof fetch;
}
