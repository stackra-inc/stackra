/**
 * Stackra file contract:
 * Purpose: `EgressFetchInit`, what `egressFetch` takes beside the URL: the platform's `RequestInit` plus the call
 *          site's `EgressPolicy` and, for tests or a host that sets its own, the `EgressRuntime`.
 * Boundary: a type only. `redirect` is always `manual` whatever is passed: the guard follows redirects itself, within
 *           `egress.maxRedirects`, checking every hop.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 3).
 */
import type { EgressPolicy } from "#core/types/egress-policy.type";
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/** The options of one guarded request. */
export interface EgressFetchInit extends RequestInit {
  /** The call site's bound; the strict policy (`{}`) when absent. */
  readonly egress?: EgressPolicy;

  /** The network access; `egressRuntime()` (the one set, or the platform's own) when absent. */
  readonly runtime?: EgressRuntime;
}
