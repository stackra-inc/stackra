/**
 * Stackra file contract:
 * Purpose: `ProseDefault`, what `proseDefault` read from a prop's description: a literal value or a prose note.
 * Boundary: a type only, in its own file (ADR 0305).
 * Runtime: node
 * Governing contract: STA-3297 (review M6: a structured default only when it parses as a literal).
 */

/** A default stated in words: exactly one of the two is set. */
export interface ProseDefault {
  /** The literal default (`3`, `true`, `md`, `"Copy"`), stored as the API row's `default`. */
  readonly value?: string;
  /** The default in words when it is not a literal ("today"), stored as the API row's `defaultNote`. */
  readonly note?: string;
}
