/**
 * Stackra file contract:
 * Purpose: `PROBE_PATH_TAKEN`, the refusal of a route that already sits on a probe path (`/healthz` or `/readyz`) in an
 *          app whose probe routes gen writes: its stable code, and the fix every place that reports it gives (the
 *          probe owner's own actions, queries and controllers, `checkProbePaths`; another member's or a hand-written
 *          service's route in the same host app, `probePathsInHost`). Without it the runtime's parser would refuse the
 *          duplicate path at build time with its own error instead of gen at `stackra gen`.
 * Boundary: a constant. The text never names the service runtime's vendor (plan item A48).
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the probe routes); ADR 0231 (snake_case machine codes);
 *                     STA-3274 (review MEDIUM-2).
 */

/** The taken probe path's refusal: one code and one fix. */
export const PROBE_PATH_TAKEN = {
  /** The stable refusal code (snake case, like every gen refusal). */
  code: "probe_path_taken",
  /** How to fix it. */
  fix: "move the route to another path: /healthz and /readyz are the app's health probes, which gen writes",
} as const;
