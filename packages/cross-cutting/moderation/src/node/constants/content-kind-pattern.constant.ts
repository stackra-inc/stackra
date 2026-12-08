/**
 * Stackra file contract:
 * Purpose: `CONTENT_KIND_PATTERN`, the shape of an item kind in an input: snake_case, 1 to 64 characters.
 * Boundary: a constant only.
 * Runtime: node
 * Governing contract: STA-3547.
 */

/** A snake_case kind. */
export const CONTENT_KIND_PATTERN = /^[a-z][a-z0-9_]{0,63}$/u;
