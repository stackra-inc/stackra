/**
 * Stackra file contract:
 * Purpose: `ENCORE_HOST_COMMITTED`, the folders of a member's generated output that are committed, not gitignored, when
 *          the member is a service of an existing Encore app: Encore Cloud builds that app from git and runs no gen, so
 *          the Encore services (`stackra-encore/`) and everything they import from `.stackra` (the server entry and
 *          the gen modules) must be in the commit. `stackra gen --check` then fails on a missing file there too.
 * Boundary: constant prefixes, relative to the member root, each ending in `/`.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing Encore app); ADR 0294 (decision 10);
 *                     STA-2932.
 */
import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";

/** The committed output folders of a member of an existing Encore app. */
export const ENCORE_HOST_COMMITTED: readonly string[] = [
  `${ENCORE_SERVICES_DIR}/`,
  ".stackra/entry/",
  ".stackra/gen/",
];
