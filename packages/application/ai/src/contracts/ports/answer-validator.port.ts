/**
 * Stackra file contract:
 * Purpose: `AnswerValidator`, the port the assistant server checks each `data-blocks` part through before it sends
 *          one: every problem of the answer document against the allowed catalogue blocks, `[]` when it is valid.
 * Boundary: an abstract class (classes are the only DI tokens). `@stackra/ai` cannot import `@stackra/experience`'s
 *           `validateDocument` without closing a package cycle through `@stackra/rules`, so the binding lives outside
 *           it: `@stackra/blocks/answer` (phase 2) wraps `validateDocument` with kind `answer`, and the app's
 *           composition root binds it. With no binding the server refuses every part (`checkAnswer`, fail closed).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 22 and 28, amendment of 2026-12-05).
 */
import { Port } from "@stackra/contracts";

import type { AnswerProblem } from "#contracts/types/answer-problem.type";
import type { BlocksPart } from "#contracts/wire/blocks-part.type";

/** Checks an answer document before it is sent. */
export abstract class AnswerValidator extends Port {
  /** Type-only port key, so `DriverName<AnswerValidator>` narrows to this port's drivers. */
  declare readonly "~key": "ai.AnswerValidator";

  /**
   * Every problem of `part`'s document, `[]` when it is valid; `allowed` narrows the catalogue keys.
   *
   * @example
   * const problems = validator.validate(part, config.server.blocks.allowed);
   */
  abstract validate(part: BlocksPart, allowed?: readonly string[]): readonly AnswerProblem[];
}
