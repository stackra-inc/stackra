/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_SERVER_LIMITS`, the assistant server's own hard bounds: the largest inbound frame it reads, how
 *          many `clientId`s per thread it remembers to drop a repeated send, how often it writes an SSE comment to
 *          keep a stream open, and how many uploads a person may make a minute when no `RateLimitStore` is bound.
 * Boundary: data only. The per-person and per-scope rates, the step and ask limits and the approval lifetime are the
 *           effective configuration's (`limits.rate`, `models.maxSteps`, `tools.askUser`, `tools.approvals`), not
 *           these.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); the wire bounds of `ASSISTANT_WIRE_LIMITS`.
 */

/** The server's hard bounds. */
export const ASSISTANT_SERVER_LIMITS = Object.freeze({
  /** The largest inbound frame read, in UTF-8 bytes: a full-length `send` (20,000 characters) and a page context. */
  inboundBytes: 128 * 1024,
  /** How many recent `clientId`s each thread remembers. */
  clientIds: 200,
  /** How many threads' in-process state (handles, asks, repeated sends) a server keeps; the least recent go first. */
  threads: 1000,
  /** How often an SSE stream gets a comment line, in milliseconds. */
  sseHeartbeatMs: 15_000,
  /** How many uploads one person may make a minute in this process when no `RateLimitStore` is bound. */
  uploadsPerMinute: 20,
});
