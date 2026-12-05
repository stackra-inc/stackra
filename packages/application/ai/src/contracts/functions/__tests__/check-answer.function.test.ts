/**
 * Stackra file contract:
 * Purpose: tests of `checkAnswer` and the `AnswerValidator` port: with no validator bound every part is refused
 *          (`no_validator`), and a bound validator's problems pass through with the allow-list it was given.
 * Boundary: test only; a hand-written validator stands in for phase 2's `@stackra/blocks/answer` binding.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 22 and 28, amendment of 2026-12-05).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkAnswer } from "#contracts/functions/check-answer.function";
import { AnswerValidator } from "#contracts/ports/answer-validator.port";
import type { AnswerProblem } from "#contracts/types/answer-problem.type";
import type { BlocksPart } from "#contracts/wire/blocks-part.type";

/** A one-block answer. */
const PART: BlocksPart = {
  v: 1,
  catalogue: "1.0",
  blocks: [{ block: "answer.kpi", props: { label: "x", value: 1 } }],
};

/** A validator that allows only the keys it is told. */
class KeyValidator extends AnswerValidator {
  validate(part: BlocksPart, allowed?: readonly string[]): readonly AnswerProblem[] {
    return part.blocks.flatMap((node, index) =>
      allowed === undefined || allowed.includes(node.block)
        ? []
        : [{ path: String(index), code: "unknown_block", block: node.block }],
    );
  }
}

describe("checkAnswer", () => {
  it("fails closed when no validator is bound", () => {
    expect(checkAnswer(PART, undefined)).toEqual([{ path: "", code: "no_validator" }]);
  });

  it("passes the bound validator's problems through", () => {
    expect(checkAnswer(PART, new KeyValidator())).toEqual([]);
    expect(checkAnswer(PART, new KeyValidator(), ["answer.table"])).toEqual([
      { path: "0", code: "unknown_block", block: "answer.kpi" },
    ]);
  });
});
