/**
 * Stackra file contract:
 * Purpose: `PROBE_PATHS`, the two health routes every Stackra app serves (`GET /healthz`, liveness, and
 *          `GET /readyz`, readiness), which `@stackra/app`'s `answerProbe` answers through `ServerApp.probe` and gen's
 *          Encore API emitter writes one raw endpoint for each, in the one service of the app that owns them
 *          (`probeOwnerOf`). `/readyz` is the exact path runway's Encore Cloud verify polls (`READINESS_PATH` of
 *          `encore-cloud-provider.driver.ts`, `<origin>/readyz` with the origin's trailing slashes trimmed).
 * Boundary: a constant. The paths are the runtime's and runway's contract, so this list never grows on its own: a new
 *           probe route lands in `answerProbe` first. Gen does not depend on runway or read the runtime's source, so
 *           the equality is kept by this comment and the probe tests of both sides, not by an import.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the probe routes); registry gap R-27 (owner decision 23:
 *                     the health routes); STA-1385 (runway verify reads /readyz); STA-3274.
 */

/** The health routes of a Stackra app, in the order gen writes their endpoints: liveness, then readiness. */
export const PROBE_PATHS = ["/healthz", "/readyz"] as const;
