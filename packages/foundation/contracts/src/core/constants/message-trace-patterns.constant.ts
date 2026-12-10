/**
 * Stackra file contract:
 * Purpose: `MESSAGE_TRACE_PATTERNS`, what a `MessageTrace` field must look like to be carried on: a W3C `traceparent`
 *          (version, 32-hex trace id, 16-hex span id, flags), a `tracestate` (printable ASCII, at most 512 characters,
 *          as W3C caps it) and a correlation id (a plain id, as `requestIdOf` takes one).
 * Boundary: constants only. A field that fails its pattern is dropped, never repaired, so nothing a producer outside the
 *           framework wrote reaches a span, a log line or a report as it came (ADR 0147 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); W3C Trace Context.
 */

/** The patterns of the three fields of a `MessageTrace`. */
export const MESSAGE_TRACE_PATTERNS = Object.freeze({
  /** `00-<32 hex>-<16 hex>-<2 hex>`, lower-case. */
  traceparent: /^[\da-f]{2}-[\da-f]{32}-[\da-f]{16}-[\da-f]{2}$/,
  /** Printable ASCII, 1 to 512 characters. */
  tracestate: /^[ -~]{1,512}$/,
  /** Word characters, dots, colons and dashes, 1 to 128 of them. */
  correlationId: /^[\w.:-]{1,128}$/,
});
