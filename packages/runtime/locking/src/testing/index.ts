/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/locking: the shared `LockDriver` conformance suite (`runLockConformance`)
 *          every driver of the port runs on the engine and Workers targets (ADR 0542 conformance plan), until
 *          `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Test code only; no production entry imports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0269; ADR 0542.
 */
export { runLockConformance } from "#testing/functions/run-lock-conformance.function";
export type { LockConformanceOptions } from "#testing/types/lock-conformance-options.type";
export type { LockConformanceResult } from "#testing/types/lock-conformance-result.type";
