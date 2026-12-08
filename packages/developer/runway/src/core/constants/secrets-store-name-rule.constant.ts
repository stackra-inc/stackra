/**
 * Stackra file contract:
 * Purpose: `SECRETS_STORE_NAME_RULE`, `SECRETS_STORE_NAME_PATTERN` in words, quoted by every message that refuses a
 *          Secrets Store secret name (the runway schema and the sync preflight), so a person reads one wording.
 * Boundary: a constant only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); STA-3698.
 */

/** The store's name rule in words, with the pattern itself for a reader who searches for it. */
export const SECRETS_STORE_NAME_RULE =
  "lower-case letters, digits and underscores only (^[a-z0-9_]+$)";
