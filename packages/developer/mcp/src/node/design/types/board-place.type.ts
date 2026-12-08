/**
 * Stackra file contract:
 * Purpose: `BoardPlace`, where one position of a board sits: the overlay element around it, every `return` expression
 *          around it (with the function that holds it) and every `? :` arm it sits in. Two elements can draw together
 *          only when their places allow it (`canDrawTogether`), which the one-main-action rule needs.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** A position's place in a board. */
export type BoardPlace = {
  /** The start of the innermost overlay element around it, or -1 for the page. */
  readonly overlay: number;
  /** Every `return` expression around it: its span and the start of the function body that holds it (-1 for none). */
  readonly returns: readonly {
    readonly start: number;
    readonly end: number;
    readonly fn: number;
  }[];
  /** Every `? :` it sits in (by the index of its `?`), and which arm: 0 before the colon, 1 after it. */
  readonly arms: readonly { readonly id: number; readonly arm: 0 | 1 }[];
};
