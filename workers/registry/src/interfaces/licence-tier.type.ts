/**
 * Stackra file contract:
 * Purpose: `LicenceTier`: which licence badge an item's card shows (STA-3826): `open` (open source), `pro` (a
 *          `licensed` scope, Stackra Pro) or `proprietary` (anyone may install, all rights reserved).
 * Boundary: type only; decided by `licenceTierOf`.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3 and 10); STA-3826.
 */

/** Which licence badge an item's card shows. */
export type LicenceTier = "open" | "pro" | "proprietary";
