/**
 * Stackra file contract:
 * Purpose: `EdgeCache`: a data centre's Workers cache: the registry's own named cache
 *          (`caches.open("stackra-registry-licences")`), never the zone-wide `caches.default` (STA-3976 F4).
 * Boundary: types only. Each interface is a subset of the platform's; never add a member the Worker does not call.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 3).
 */

/** A data centre's Workers cache. */
export interface EdgeCache {
  /** Resolves to the cached response for the request, or undefined on a miss. */
  match: (request: Request) => Promise<Response | undefined>;
  /** Stores a response for the request in this data centre's cache. */
  put: (request: Request, response: Response) => Promise<void>;
  /** Removes the entry for the request in this data centre; resolves to whether one was there. */
  delete: (request: Request) => Promise<boolean>;
}
