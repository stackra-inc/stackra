/**
 * Stackra file contract:
 * Purpose: proves `localizedTextOf` picks the exact locale, then its language, then English, then the first text
 *          written, skips empty texts, and answers an empty string for no text.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0403; STA-3735.
 */
import { localizedTextOf } from "#core/functions/localized-text-of.function";

const TEXT = { en: "Done", ar: "تم", "fr-CA": "Terminé (CA)" };

describe("localizedTextOf", () => {
  it("picks the exact locale first", () => {
    expect(localizedTextOf(TEXT, "fr-CA")).toBe("Terminé (CA)");
    expect(localizedTextOf(TEXT, "ar")).toBe("تم");
  });

  it("falls back to the language, then to English", () => {
    expect(localizedTextOf(TEXT, "ar-EG")).toBe("تم");
    expect(localizedTextOf(TEXT, "de")).toBe("Done");
  });

  it("skips empty texts and falls back to the first one written", () => {
    expect(localizedTextOf({ en: "", nl: "Klaar" }, "ar")).toBe("Klaar");
    expect(localizedTextOf({ ar: "", en: "Done" }, "ar")).toBe("Done");
  });

  it("answers an empty string for no text", () => {
    expect(localizedTextOf(null, "en")).toBe("");
    expect(localizedTextOf(undefined, "en")).toBe("");
    expect(localizedTextOf({}, "en")).toBe("");
  });
});
