/**
 * Stackra file contract:
 * Purpose: `BakeoffResult`, one driver's run on one clip: the error counts against the reference, the milliseconds to
 *          the first result and to the end, or the failure's message.
 * Boundary: a type only; it holds counts and timings, never the transcript or the audio, so a report built from it
 *           carries no one's words.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5); ADR 0305 (rules 10 and 12); STA-3330.
 */
import type { BakeoffDialect } from "#core/types/bakeoff-dialect.type";
import type { WordErrorScore } from "#core/types/word-error-score.type";

/** One driver on one clip. */
export interface BakeoffResult {
  /** The driver's name in the bake-off. */
  readonly driver: string;
  /** The clip's id. */
  readonly sample: string;
  /** The clip's dialect. */
  readonly dialect: BakeoffDialect;
  /** The error counts, when the driver answered. */
  readonly score?: WordErrorScore;
  /** Milliseconds from the start to the first result, interim or final. */
  readonly firstResultMs?: number;
  /** Milliseconds from the start to the end of the stream. */
  readonly totalMs?: number;
  /** The failure's message, when the driver failed. */
  readonly error?: string;
}
