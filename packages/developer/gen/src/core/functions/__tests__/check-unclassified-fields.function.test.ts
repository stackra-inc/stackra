/**
 * Stackra file contract:
 * Purpose: unit tests of `checkUnclassifiedFields` (the gen rule `field_unclassified`): a model field whose name looks
 *          personal or secret is refused without a class; `@Classified`, a `@Classify` class or an `@Unclassified`
 *          reason each satisfy it; a count (`inputTokens`) or a secret's name (`secretName`) is not caught; a shape that
 *          is not a model is not checked; and the commerce fixture member, which classifies its fields, passes.
 * Boundary: test only; runs on the data-class IR builders over the commerce fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0147 (amendment 2026-12-09, STA-3957).
 */
import { describe, expect, it } from "@stackra/testing";

import { DATA_CLASS_IR } from "#core/__tests__/fixtures/data-class-ir.fixture";
import { checkUnclassifiedFields } from "#core/functions/check-unclassified-fields.function";
import { unclassifiedFieldEnding } from "#core/functions/unclassified-field-ending.function";
import type { FieldIR } from "#core/types/field-ir.type";

const { CLINICAL_NOTE, classify, field, irOf, model, shapeOf } = DATA_CLASS_IR;

/** The subjects refused on a `Token` model holding `fields`. */
function refused(fields: readonly FieldIR[], facets: Parameters<typeof model>[2] = []): string[] {
  const token = model("Token", [], facets);
  return checkUnclassifiedFields(irOf([token], [shapeOf(token, fields)])).map(
    (error) => `${error.code} ${error.subject}`,
  );
}

describe("unclassifiedFieldEnding", () => {
  it("matches personal and secret endings in any case or separator", () => {
    expect(unclassifiedFieldEnding("token_hash")).toBe("tokenhash");
    expect(unclassifiedFieldEnding("ownerEmail")).toBe("email");
    expect(unclassifiedFieldEnding("wrapped")).toBe("wrapped");
    expect(unclassifiedFieldEnding("BILLING_PHONE_NUMBER")).toBe("phonenumber");
  });

  it("leaves counts, references and plain fields alone", () => {
    expect(unclassifiedFieldEnding("inputTokens")).toBeUndefined();
    expect(unclassifiedFieldEnding("secretName")).toBeUndefined();
    expect(unclassifiedFieldEnding("wrappedBy")).toBeUndefined();
    expect(unclassifiedFieldEnding("status")).toBeUndefined();
  });
});

describe("checkUnclassifiedFields", () => {
  it("refuses a personal- or secret-looking model field with no class and no reason", () => {
    expect(refused([field("tokenHash"), field("email"), field("status")])).toEqual([
      "field_unclassified Token.tokenHash",
      "field_unclassified Token.email",
    ]);
  });

  it("accepts @Classified, a @Classify class or an @Unclassified reason", () => {
    expect(
      refused(
        [
          field("email", "personal"),
          field("note"),
          {
            ...field("tokenHash"),
            unclassified: "SHA-256 of the token; the token is never stored",
          },
          field("apiKey", "credential"),
        ],
        [classify("note", CLINICAL_NOTE)],
      ),
    ).toEqual([]);
    expect(refused([field("secret")], [classify("secret", CLINICAL_NOTE)])).toEqual([]);
  });

  it("checks models only, never another shape kind", () => {
    const token = model("Token");
    const input = { ...shapeOf(token, [field("password")]), kind: "schema" as const };
    expect(checkUnclassifiedFields(irOf([{ ...token, kind: "schema" }], [input]))).toEqual([]);
  });

  it("names the field, the ending and both ways out", () => {
    const [error] = checkUnclassifiedFields(
      irOf([model("Token")], [shapeOf(model("Token"), [field("refreshToken")])]),
    );
    expect(error?.message).toContain('ends with "token"');
    expect(error?.fix).toContain("@Classified(DataClassification.<Class>)");
    expect(error?.fix).toContain("@Unclassified(");
  });

  it("passes the commerce fixture member", () => {
    expect(checkUnclassifiedFields(irOf([], []))).toEqual([]);
  });
});
