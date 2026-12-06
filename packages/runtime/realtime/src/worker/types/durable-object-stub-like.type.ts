/**
 * Stackra file contract:
 * Purpose: `DurableObjectStubLike`, the stub of one Durable Object as @stackra/realtime uses it: a `fetch`.
 * Boundary: a structural subset of the Workers `DurableObjectStub`, so no Cloudflare type package is needed (ADR 0542
 *           decision 5).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** A stub of one object. */
export interface DurableObjectStubLike {
  /** Sends `request` to the object. */
  fetch: (request: Request) => Promise<Response>;
}
