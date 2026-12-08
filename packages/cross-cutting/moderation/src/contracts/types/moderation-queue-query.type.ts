/**
 * Stackra file contract:
 * Purpose: `ModerationQueueQuery`, which cases a staff page asks for: by status (open and in review by default), by
 *          item kind, a page at a time.
 * Boundary: a type only. The store orders cases by open reports, most first, then by the oldest first report, so the
 *           most reported and longest waiting items come first.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ModerationStatus } from "#contracts/enums/moderation-status.enum";

/** A queue query. */
export interface ModerationQueueQuery {
  /** Only cases in these states; open and in review when absent. */
  readonly statuses?: readonly ModerationStatus[];

  /** Only items of this kind. */
  readonly kind?: string;

  /** At most this many (1 to 100, default 25). */
  readonly limit?: number;

  /** The page cursor. */
  readonly cursor?: string;
}
