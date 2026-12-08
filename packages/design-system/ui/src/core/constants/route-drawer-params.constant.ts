/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_PARAMS`, the names of the search parameters a drawer addressed by the URL keeps its state
 *          in: `step` (the step of a stepped drawer, 1-based, absent on the first) and `layer` (the stacked layers
 *          open over it, their ids joined by dots).
 * Boundary: data only; the route is the drawer itself, so neither parameter opens one.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (decision 2, the route is the state); STA-3051.
 */

/** The search parameters of a drawer addressed by the URL. */
export const ROUTE_DRAWER_PARAMS = Object.freeze({ step: "step", layer: "layer" });
