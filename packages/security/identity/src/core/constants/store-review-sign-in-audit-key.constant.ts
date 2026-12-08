/**
 * Stackra file contract:
 * Purpose: `STORE_REVIEW_SIGN_IN_AUDIT_KEY`, the key of the audit entry every store review sign-in check writes (`ok`
 *          or `refused` with the reason code).
 * Boundary: a module-level constant; the entry it keys never holds the address or a code.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0136 (decision 5: audit).
 */

/** The audit key of a store review sign-in check. */
export const STORE_REVIEW_SIGN_IN_AUDIT_KEY = "identity.store_review_sign_in.check@1";
