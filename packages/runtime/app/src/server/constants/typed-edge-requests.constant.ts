/**
 * Stackra file contract:
 * Purpose: `TYPED_EDGE_REQUESTS`, the requests `serveTypedCall` runs the guards over: the body-less requests of typed
 *          Encore endpoints, which `EdgeHeaderGuard` may verify by the edge's header-only signature (STA-2946).
 * Boundary: keyed by the very `Request` object, so only `serveTypedCall` (which builds no request from client input
 *           and is the only writer) can mark one; a header never marks a request typed. A request not in the set is
 *           checked by the body signature, as before: raw mode is unchanged. Internal to the package (not in a barrel).
 * Runtime: node
 * Governing contract: ADR 0437 (decision 4; STA-2946 note of 2026-11-30); ADR 0237 (STA-2934 note: typed endpoints).
 */

/** The body-less requests of typed Encore calls. */
export const TYPED_EDGE_REQUESTS = new WeakSet<Request>();
