/**
 * Stackra file contract:
 * Purpose: `SystemActorAllowance`, one reviewed entry of `SYSTEM_ACTOR_ALLOWED`: how many platform-actor lines a file
 *          may hold and why each is the platform's own job.
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0495 (decision 2, amendment of 2026-12-09); STA-3981.
 */

/** A reviewed platform-actor allowance for one runtime source file. */
export interface SystemActorAllowance {
  /** How many lines of the file the `system-actor-fallback` check lets through. */
  readonly count: number;

  /** Why the file's work is the platform's own and no wire input reaches it. */
  readonly reason: string;
}
