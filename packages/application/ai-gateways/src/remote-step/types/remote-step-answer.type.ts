/**
 * Stackra file contract:
 * Purpose: `RemoteStepAnswer`, the body of a remote worker's signed answer: the text and the token counts.
 * Boundary: a type only; travels signed, never logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/** A remote worker's answer. */
export interface RemoteStepAnswer {
  /** The answer's text. */
  readonly text: string;
  /** Tokens the worker's model read. */
  readonly inputTokens: number;
  /** Tokens it wrote. */
  readonly outputTokens: number;
}
