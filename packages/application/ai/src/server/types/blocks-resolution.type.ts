/**
 * Stackra file contract:
 * Purpose: `BlocksResolution`, what `resolveBlocks` answers: the answer document with every reference replaced by the
 *          value it names, and the problems of the references it could not resolve.
 * Boundary: a type only. A document with any problem is never sent.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 22); ADR 0110 (decision 4).
 */
import type { AnswerProblem } from "#contracts/types/answer-problem.type";
import type { BlocksPart } from "#contracts/wire/blocks-part.type";

/** A resolved answer document. */
export interface BlocksResolution {
  /** The document with its values filled in. */
  readonly part: BlocksPart;

  /** One `unresolved_ref` per reference that named no value; `[]` when every one resolved. */
  readonly problems: readonly AnswerProblem[];
}
