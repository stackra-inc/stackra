/**
 * Stackra file contract:
 * Purpose: tests of `wordsFor`: the product's words for the exact locale, then its language, then the configured
 *          default language, then the first locale written; and `undefined` when there are none.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 3 and 31).
 */
import { describe, expect, it } from "@stackra/testing";

import { wordsFor } from "#core/functions/words-for.function";

/** A name written in three locales. */
const NAME = { en: "Sage", ar: "حكيم", "ar-EG": "حكيم مصر" };

describe("wordsFor", () => {
  it("prefers the exact locale, then its language", () => {
    expect(wordsFor(NAME, "ar-EG")).toBe("حكيم مصر");
    expect(wordsFor(NAME, "ar-SA")).toBe("حكيم");
    expect(wordsFor(NAME, "en-GB")).toBe("Sage");
  });

  it("falls back to the default language, then to the first locale written", () => {
    expect(wordsFor(NAME, "fr", "ar")).toBe("حكيم");
    expect(wordsFor({ de: "Weise", en: "Sage" }, "fr")).toBe("Weise");
  });

  it("is undefined without words", () => {
    expect(wordsFor(undefined, "en")).toBeUndefined();
  });
});
