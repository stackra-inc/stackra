/**
 * Stackra file contract:
 * Purpose: `AnswerProblem`, one problem an `AnswerValidator` found in an answer document: where (a node path such as
 *          `0.children.1`), a snake_case code, and the block key when the node named one.
 * Boundary: a type only: the kit's own problem shape, not `@stackra/experience`'s `DocumentProblem`, so the contracts
 *           entry stays free of that package (it reaches back to `@stackra/ai` through `@stackra/rules`). Never
 *           echoes a prop's value.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 22 and 28, amendment of 2026-12-05).
 */

/** One problem in an answer document. */
export interface AnswerProblem {
  /** The node's path in the document (`""` for the document as a whole). */
  readonly path: string;

  /** What is wrong: `unknown_block`, `kind_not_allowed`, `invalid_props`, `no_validator`. */
  readonly code: string;

  /** The block key the node named, when it named one. */
  readonly block?: string | undefined;
}
