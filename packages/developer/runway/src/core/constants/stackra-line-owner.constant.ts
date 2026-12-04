/**
 * Stackra file contract:
 * Purpose: `STACKRA_LINE_OWNER`, the owner of Stackra's own shell lines (`stackra/console@0`) and the one npm scope
 *          they are published under (`@stackra`, so `stackra/console` is `@stackra/stackra-console`), whatever scope a
 *          product's own lines use.
 * Boundary: constant only; `checkoutLine`, `buildProduct` and the CLI's dev and build commands read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 and 0481 (amendments of 2026-12-04: one scope per owner, `stackra/*` is `@stackra`).
 */

/** Stackra's line owner and its scope. */
export const STACKRA_LINE_OWNER = Object.freeze({ owner: "stackra", scope: "@stackra" } as const);
