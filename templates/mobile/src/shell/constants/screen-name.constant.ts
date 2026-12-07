/**
 * Stackra file contract:
 * Purpose: `SCREEN_NAME`, the pattern a registered screen's route name must match (`orders`, `order-detail`): it
 *          becomes a route name and a deep-link path segment, so it stays lower-case and URL-safe.
 * Boundary: constant only; `collectScreens` reads it.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2).
 */

/** A screen's route name. */
export const SCREEN_NAME = /^[a-z][a-z0-9-]*$/;
