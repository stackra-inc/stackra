/**
 * Stackra file contract:
 * Purpose: `ExperienceAnswerValidatorDriver`, the `AnswerValidator` binding the assistant server checks each
 *          `data-blocks` part through before it sends it: `@stackra/experience`'s `validateDocument` over the part's
 *          document, with kind `answer` and the catalogue v1 classes of `answerBlocks(allowed)`.
 * Boundary: a driver of the `@stackra/ai/contracts` port (classes are the only DI tokens); the app's composition root
 *           binds it, so `@stackra/ai` never imports `@stackra/experience` (ADR 0538, amendment of 2026-12-05: the
 *           package cycle). Pure: it reads only the process-wide schema registry the block classes joined when they
 *           loaded. It returns the kit's own `AnswerProblem` shape and never echoes a prop's name or value. An
 *           allow-list that names a key outside catalogue v1 is configuration gone wrong, and the part is refused
 *           (one `allow_list_invalid` problem), never checked against a wider or narrower list than asked.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 22 and 28, amendment of 2026-12-05); ADR 0110 (decision 4).
 */
import { AnswerValidator } from "@stackra/ai/contracts";
import type { AnswerProblem, BlocksPart } from "@stackra/ai/contracts";
import { Driver } from "@stackra/container";
import { validateDocument } from "@stackra/experience";
import { ExperienceKind } from "@stackra/experience/contracts";

import { answerBlocks } from "#answer/functions/answer-blocks.function";

/** The one problem of an allow-list that names a key catalogue v1 does not hold. */
const ALLOW_LIST_INVALID: readonly AnswerProblem[] = Object.freeze([
  { path: "", code: "allow_list_invalid" },
]);

/**
 * Checks answer documents with `validateDocument`.
 *
 * @example
 * // the app's composition root
 * { port: AnswerValidator, candidates: { experience: () => import("@stackra/blocks/answer").then((m) => m.ExperienceAnswerValidatorDriver) } }
 */
export class ExperienceAnswerValidatorDriver extends Driver(AnswerValidator) {
  /**
   * Every problem of `part`'s document; `[]` when it may be sent.
   *
   * @param part - the `data-blocks` part the server is about to send.
   * @param allowed - the configuration's `blocks.allowed`; absent, the whole catalogue.
   * @example
   * new ExperienceAnswerValidatorDriver().validate(part, ["answer.kpi", "answer.table"]); // []
   */
  validate(part: BlocksPart, allowed?: readonly string[]): readonly AnswerProblem[] {
    let blocks: ReturnType<typeof answerBlocks>;
    try {
      blocks = answerBlocks(allowed);
    } catch (error) {
      if (error instanceof RangeError) return ALLOW_LIST_INVALID;
      throw error;
    }
    return validateDocument(part.blocks, { kind: ExperienceKind.Answer, blocks }).map(
      ({ path, code, block }) => (block === undefined ? { path, code } : { path, code, block }),
    );
  }
}
