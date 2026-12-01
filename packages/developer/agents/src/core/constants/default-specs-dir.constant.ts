/**
 * Stackra file contract:
 * Purpose: `DEFAULT_SPECS_DIR`, the repository-relative folder that holds the spec folders (`<key>-<slug>/`).
 * Boundary: a constant.
 * Runtime: isomorphic
 * Governing contract: ADR 0120 (decision 1, spec location); STA-2941.
 */

/** Where the specs live: `.agents/specs/<key>-<slug>/`. */
export const DEFAULT_SPECS_DIR = ".agents/specs";
