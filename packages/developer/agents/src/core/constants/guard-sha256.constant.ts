/**
 * Stackra file contract:
 * Purpose: `GUARD_SHA256`, the SHA-256 of the agent guard this release ships (`assets/hooks/guard.mjs`, the template's
 *          guard of PR 78 byte for byte). `stackra agents sync` delivers the asset only when its bytes hash to this
 *          value, so a guard changed inside an installed package is refused, not copied into an app.
 * Boundary: a frozen value. Changing the guard means changing this value and adding it to `SHIPPED_GUARD_SHA256`;
 *           a test fails while the two disagree with the asset.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268: one source for the
 *                     guard, in core).
 */

/** The hex SHA-256 of `assets/hooks/guard.mjs`. */
export const GUARD_SHA256 = "0e7403e24a588f9d58a1b3b27837eca778a6e9d29ef4c864aab8c1263b4d6141";
