/**
 * Stackra file contract:
 * Purpose: `ModerationQueuePage`, one page of the staff queue and the cursor of the next.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ModerationCase } from "#contracts/types/moderation-case.type";

/** A page of cases. */
export interface ModerationQueuePage {
  /** The cases, in queue order. */
  readonly cases: readonly ModerationCase[];

  /** The cursor of the next page; absent on the last. */
  readonly next?: string;
}
