/**
 * Stackra file contract:
 * Purpose: `CLOSE_HOOK_TIMEOUT_MS`, the longest one `onApplicationShutdown()` hook may take when a `Container` closes
 *          (STA-3956): ten seconds, past which the hook is reported as timed out and the next one runs, so one hung
 *          connection pool never keeps the telemetry drivers from flushing.
 * Boundary: data only; `Container.close({ hookTimeoutMs })` overrides it per call. It bounds each hook, not the whole
 *           close: a platform's own grace period (a Worker's `waitUntil`, a container's SIGTERM grace) still applies.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (lifecycle); ADR 0143 as amended by 0263; ADR 0184 (amendment of 9 Dec 2026,
 *                     STA-3956: shutdown always flushes telemetry).
 */

/** The longest one shutdown hook may take, in milliseconds. */
export const CLOSE_HOOK_TIMEOUT_MS = 10_000;
