/**
 * Stackra file contract:
 * Purpose: proves `reasonProblemOf`: a reason is required by default, so an empty or blank one is refused; an optional
 *          one may be left out; a reason shorter than `minLength` after trimming is too short, counted by code point;
 *          and a reason that passes has no problem.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3049 and STA-3033 (a reason before an audited change).
 */
import { reasonProblemOf } from "#core/functions/reason-problem-of.function";

describe("reasonProblemOf", () => {
  it("requires a reason by default, so an empty or blank one is refused", () => {
    expect(reasonProblemOf("")).toBe("required");
    expect(reasonProblemOf("   \n\t")).toBe("required");
    expect(reasonProblemOf("", { isRequired: true })).toBe("required");
  });

  it("lets an optional reason be left out", () => {
    expect(reasonProblemOf("", { isRequired: false })).toBeUndefined();
    expect(reasonProblemOf("  ", { isRequired: false })).toBeUndefined();
  });

  it("passes a reason that is there", () => {
    expect(reasonProblemOf("Customer asked to close the account")).toBeUndefined();
    expect(reasonProblemOf("x")).toBeUndefined();
  });

  it("refuses a reason shorter than the minimum after trimming", () => {
    expect(reasonProblemOf("  late  ", { minLength: 5 })).toBe("too-short");
    expect(reasonProblemOf("later", { minLength: 5 })).toBeUndefined();
    expect(reasonProblemOf("ab", { isRequired: false, minLength: 3 })).toBe("too-short");
  });

  it("counts characters by code point", () => {
    expect(reasonProblemOf("\u{1F600}\u{1F600}", { minLength: 2 })).toBeUndefined();
    expect(reasonProblemOf("سبب", { minLength: 3 })).toBeUndefined();
    expect(reasonProblemOf("سب", { minLength: 3 })).toBe("too-short");
  });
});
