/**
 * Stackra file contract:
 * Purpose: `RUNTIME_LOGS`, a test fixture: log and error lines a running service writes, which the dev output filter
 *          must pass exactly as written. The first lines are recorded from the same real run as `RUNTIME_BANNER` (two
 *          requests' log lines, printed after the banner; their span and trace ids are replaced with `<span-id>` and
 *          `<trace-id>`); the rest are written by hand to cover what that run did
 *          not print: an error line, a stack line, a blank line between them and a line that merely resembles the
 *          banner's API line.
 * Boundary: test support only; never imported by package code.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item A48 (2026-12-04 amendment, step C: nothing else from the
 *                     runtime's output may be lost); review L4.
 */

/** Lines a running service writes; each must reach the developer exactly as written. */
export const RUNTIME_LOGS = [
  // Recorded.
  "9:14PM INF starting request endpoint=ping service=hello span_id=<span-id> trace_id=<trace-id>",
  "9:14PM INF request completed code=ok duration=1.631042 endpoint=ping service=hello span_id=<span-id> trace_id=<trace-id>",
  // Written by hand.
  '12:00:02 ERR orders: request failed error="connect ECONNREFUSED 127.0.0.1:6379"',
  "    at Socket.connect (node:net:1)",
  "",
  "  Your API is running in a test: this log line is not the banner's API line",
].join("\n");
