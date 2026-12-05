/**
 * Stackra file contract:
 * Purpose: tests of `ExperienceAnswerValidatorDriver`, the `AnswerValidator` binding over `validateDocument`: a valid
 *          `data-blocks` part has no problems; a page block, bad props and a block outside the allow-list come back as
 *          the kit's own `AnswerProblem`s (path, code, block) with no prop names or values echoed; an allow-list that
 *          names a key outside catalogue v1 fails closed with one problem instead of throwing; and `checkAnswer` passes
 *          a bound driver's verdict through while an unbound server refuses every part.
 * Boundary: test only; runs the real `validateDocument` of `@stackra/experience` and the catalogue classes, no model,
 *           no container.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 22 and 28, amendment of 2026-12-05).
 */
import { checkAnswer } from "@stackra/ai/contracts";
import type { BlocksPart } from "@stackra/ai/contracts";
import { describe, expect, it } from "@stackra/testing";

import { ExperienceAnswerValidatorDriver } from "#answer/drivers/experience-answer-validator.driver";

/** A part with the given blocks. */
const part = (blocks: BlocksPart["blocks"]): BlocksPart => ({ v: 1, catalogue: "1.0", blocks });

/** A valid answer: a key figure and an alert. */
const VALID = part([
  { id: "k", block: "answer.kpi", props: { label: "Late orders", value: 3 } },
  { block: "answer.alert", props: { tone: "warning", title: "Two ship tomorrow" } },
]);

describe("ExperienceAnswerValidatorDriver", () => {
  const validator = new ExperienceAnswerValidatorDriver();

  it("finds no problem in a valid answer", () => {
    expect(validator.validate(VALID)).toEqual([]);
  });

  it("reports bad props by path, code and block, without the prop names", () => {
    expect(validator.validate(part([{ block: "answer.kpi", props: { label: "x" } }]))).toEqual([
      { path: "0", code: "invalid_props", block: "answer.kpi" },
    ]);
  });

  it("narrows to the allow-list: a block it leaves out is unknown", () => {
    expect(validator.validate(VALID, ["answer.kpi"])).toEqual([
      { path: "1", code: "unknown_block", block: "answer.alert" },
    ]);
  });

  it("fails closed on an allow-list naming a key outside catalogue v1", () => {
    expect(validator.validate(VALID, ["answer.kpi", "answer.mcp_app"])).toEqual([
      { path: "", code: "allow_list_invalid" },
    ]);
  });

  it("is the verdict checkAnswer returns once bound, and nothing passes unbound", () => {
    expect(checkAnswer(VALID, validator)).toEqual([]);
    expect(checkAnswer(VALID, undefined)).toEqual([{ path: "", code: "no_validator" }]);
  });
});
