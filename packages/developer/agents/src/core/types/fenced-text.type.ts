/**
 * Stackra file contract:
 * Purpose: `FencedText`, Markdown split into its fenced blocks (each with its language and lines) and the rest.
 * Boundary: type only; `fences` builds it.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27, FR-28); STA-2941.
 */

/** The blocks and the text outside them. */
export type FencedText = {
  /** Each opening fence's language, lower-cased (`""` when none). */
  readonly langs: string[];

  /** Each block's lines. */
  readonly bodies: string[][];

  /** The text without the blocks. */
  readonly rest: string;
};
