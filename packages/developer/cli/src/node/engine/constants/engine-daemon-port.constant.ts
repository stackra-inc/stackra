/**
 * Stackra file contract:
 * Purpose: `ENGINE_DAEMON_PORT`, the engine daemon's fixed main local port (9500): doctor names the program holding
 *          it (`engineDaemonHolder`), and the dev database lookup ties a running app to that daemon
 *          (`engineAppRunning`).
 * Boundary: a number only; the engine fixes it, Stackra never moves it.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5; STA-3299.
 */

/** The engine daemon's main local port. */
export const ENGINE_DAEMON_PORT = 9500;
