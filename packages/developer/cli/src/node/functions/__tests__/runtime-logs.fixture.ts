/**
 * Stackra file contract:
 * Purpose: `RUNTIME_LOGS`, a test fixture: log and error lines a running service writes, which the dev output filter
 *          must pass exactly as written, a line that merely resembles the banner's API line included.
 * Boundary: test support only; never imported by package code.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item A48 (2026-12-04 amendment, step C: nothing else from the
 *                     runtime's output may be lost).
 */

/** Lines a running service writes; each must reach the developer exactly as written. */
export const RUNTIME_LOGS = [
  "12:00:01 INF orders: listening on http://127.0.0.1:4000 endpoint=health",
  '12:00:02 ERR orders: request failed error="connect ECONNREFUSED 127.0.0.1:6379"',
  "    at Socket.connect (node:net:1)",
  "",
  "  Your API is running in a test: this log line is not the banner's API line",
].join("\n");
