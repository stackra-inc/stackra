/**
 * Stackra file contract:
 * Purpose: `TIER_NEUTRAL_PATH`, the paths that never raise a diff's tier floor: specs, changesets, the docs app,
 *          Markdown and tests.
 * Boundary: a regular expression.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (tier floors); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Tested against a repository-relative path. */
export const TIER_NEUTRAL_PATH =
  /^\.agents\/specs\/|^\.changeset\/|^apps\/docs\/|\.mdx?$|\/__tests__\//;
