/**
 * Stackra file contract:
 * Purpose: `SIGN_IN_FAILED_AUDIT_KEY`, the key of the audit entry every failed BFF sign-in callback writes (`refused`
 *          with the code `sign_in_<reason>`, STA-3966), so a burst of state or nonce mismatches is visible to security.
 * Boundary: a module-level constant; the entry it keys holds the reason only, never a token, code, state or nonce.
 * Runtime: isomorphic
 * Governing contract: STA-3966; ADR 0136 (decision 5: audit); ADR 0212.
 */

/** The audit key of a failed sign-in callback. */
export const SIGN_IN_FAILED_AUDIT_KEY = "identity.sign_in.failed@1";
