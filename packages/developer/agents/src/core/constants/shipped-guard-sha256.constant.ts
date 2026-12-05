/**
 * Stackra file contract:
 * Purpose: `SHIPPED_GUARD_SHA256`, the SHA-256 of every agent guard the kit (or, before it, the template) has ever
 *          shipped. `stackra agents sync` replaces a delivered guard only when its bytes are one of these, so an older
 *          shipped guard is upgraded and a guard someone changed by hand is reported as a conflict, never overwritten:
 *          a hand-changed guard may hold a rule the app added, and sync must not loosen it.
 * Boundary: a frozen list; each release that changes the guard appends the new hash (`GUARD_SHA256`) and keeps the old.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */
import { GUARD_SHA256 } from "#core/constants/guard-sha256.constant";

/** Every shipped guard's hex SHA-256, oldest first. The template's PR 78 guard is the first and current one. */
export const SHIPPED_GUARD_SHA256: readonly string[] = Object.freeze([GUARD_SHA256]);
