/**
 * Stackra file contract:
 * Purpose: `SELF_HOSTED_DESTINATIONS`, the destinations that run on a host the app's owner runs, not in a vendor's
 *          cloud: `compose`, the default hosting preset's destination (owner ruling 2 of 2026-12-04). An environment
 *          that ships only to these is placed by whoever runs the host, so `checkEnvironmentRegion` asks it for no
 *          region and no vendor account.
 * Boundary: a frozen list of names, internal to the root runway checks. Whether a destination has a driver is
 *           `DRIVEN_TARGETS`'s question, not this list's.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 1); ADR 0524; plan A42 (owner ruling 2); STA-3273.
 */

/** The destinations a self-hosted environment ships to. */
export const SELF_HOSTED_DESTINATIONS: readonly string[] = Object.freeze(["compose"]);
