/**
 * Stackra file contract:
 * Purpose: `READINESS_CACHE_MS`, how long one readiness result answers `GET /readyz` before the health checks run
 *          again. `/readyz` is public (the platform's checker and runway's verify reach it with no credential), so
 *          without a cache every request would query the database, the cache and any provider a check pings; with it, a
 *          caller looping the route costs at most one round of checks per window, and concurrent requests share the
 *          round in flight (`readinessOf`). A failure is reported to the error reporter only when the down set changes.
 * Boundary: a constant only. Short on purpose: an orchestrator polls every few seconds and must see a failure within
 *           one or two polls, so the window stays below a typical probe period (5 to 10 seconds).
 * Runtime: node
 * Governing contract: registry gap R-27 (owner decision 23: the health routes); ADR 0091 (amendment of 2026-12-05:
 *                     the probe routes); STA-3274 (review MEDIUM-1: public readiness is cached and single-flight).
 */

/** Milliseconds one readiness result is reused for. */
export const READINESS_CACHE_MS = 2000;
