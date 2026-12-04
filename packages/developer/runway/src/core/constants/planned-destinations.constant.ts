/**
 * Stackra file contract:
 * Purpose: `PLANNED_DESTINATIONS`, the destinations Runway's next driver serves but no driver ships to yet: `compose`,
 *          the self-hosted default (owner ruling 2 of 2026-12-04; its driver is loop 1 step 10). `runway validate`
 *          warns about one instead of refusing it, so a created app whose environments default to self-hosting
 *          validates with no vendor account.
 * Boundary: a frozen list of names. The deploy guard is unchanged: `providerFor` still refuses a target no provider
 *           serves before any step runs, so nothing ships to a planned destination. A destination leaves this list
 *           for `DRIVEN_TARGETS` when its driver lands.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 1); owner decision O8 (2026-11-04); plan A42, loop 1 step 10.
 */

/** Destinations with a driver on the way and none yet. */
export const PLANNED_DESTINATIONS: readonly string[] = Object.freeze(["compose"]);
