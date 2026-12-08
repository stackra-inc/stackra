/**
 * Stackra file contract:
 * Purpose: proves `failureWordsOf`: every failure kind is worded by its own title and description keys, a step that
 *          is drawn has its label key and the step `none` has none, and the kinds never share words.
 * Boundary: unit test of a pure function; the words themselves are proved present in every locale by the keys test.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0080 (typed i18n keys); STA-3746 (one error list).
 */
import { FailureKind } from "#contracts/enums/failure-kind.enum";
import { failureWordsOf } from "#core/functions/failure-words-of.function";

describe("failureWordsOf", () => {
  it.each([...FailureKind])("words the %s kind by its own keys", (kind) => {
    const segment = kind.replaceAll("-", "_");
    expect(failureWordsOf({ kind, step: "none" })).toEqual({
      title: `ui::failure.${segment}.title`,
      description: `ui::failure.${segment}.description`,
    });
  });

  it("labels each step that is drawn, and none for the step none", () => {
    expect(failureWordsOf({ kind: "network", step: "retry" }).step).toBe("ui::failure.step.retry");
    expect(failureWordsOf({ kind: "conflict", step: "reload" }).step).toBe(
      "ui::failure.step.reload",
    );
    expect(failureWordsOf({ kind: "expired", step: "sign-in" }).step).toBe(
      "ui::failure.step.sign_in",
    );
    expect(failureWordsOf({ kind: "integration", step: "settings" }).step).toBe(
      "ui::failure.step.settings",
    );
    expect(failureWordsOf({ kind: "validation", step: "none" })).not.toHaveProperty("step");
  });

  it("never words two kinds alike", () => {
    const titles = FailureKind.map((kind) => failureWordsOf({ kind, step: "none" }).title);
    expect(new Set(titles).size).toBe(FailureKind.length);
  });
});
