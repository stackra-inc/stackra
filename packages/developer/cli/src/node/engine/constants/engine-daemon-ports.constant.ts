/**
 * Stackra file contract:
 * Purpose: `ENGINE_DAEMON_PORTS`, the local ports the engine daemon holds for itself (9400 to 9900: its API, its
 *          dashboards and its database proxy), seen held by the delivered 1.58.10 daemon on 2026-12-05. A gateway port
 *          among them would be held by the daemon whether or not an app runs, so `engineAppRunning` never accepts one
 *          (re-review N1).
 * Boundary: data only; the main port, 9500, is also `ENGINE_DAEMON_PORT`.
 * Runtime: node
 * Governing contract: STA-3299 (re-review N1).
 */

/** The engine daemon's own ports. */
export const ENGINE_DAEMON_PORTS: ReadonlySet<number> = new Set([
  9400, 9500, 9600, 9700, 9800, 9900,
]);
