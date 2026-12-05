/**
 * Stackra file contract:
 * Purpose: `checkAnswer(part, validator, allowed?)`, the server's gate before a `data-blocks` part leaves: the
 *          validator's problems, or one `no_validator` problem when none is bound.
 * Boundary: pure. Fails closed: a server with no `AnswerValidator` bound sends no generative UI at all, never an
 *           unchecked one (ADR 0538 decision 22).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 22 and 28, amendment of 2026-12-05).
 */
import type { AnswerValidator } from "#contracts/ports/answer-validator.port";
import type { AnswerProblem } from "#contracts/types/answer-problem.type";
import type { BlocksPart } from "#contracts/wire/blocks-part.type";

/** The single problem of a server with no validator bound. */
const UNBOUND: readonly AnswerProblem[] = Object.freeze([{ path: "", code: "no_validator" }]);

/**
 * The problems of `part`; `[]` means it may be sent.
 *
 * @example
 * if (checkAnswer(part, validator, allowed).length > 0) dropTheBlocks();
 */
export function checkAnswer(
  part: BlocksPart,
  validator: AnswerValidator | undefined,
  allowed?: readonly string[],
): readonly AnswerProblem[] {
  return validator === undefined ? UNBOUND : validator.validate(part, allowed);
}
