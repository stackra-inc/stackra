/**
 * Stackra file contract:
 * Purpose: proves `typedNameMatches`, the gate of the type-the-name confirmation: it forgives case, spaces at the ends
 *          and inside, Unicode form and marks (accents, Arabic short vowels, the tatweel), refuses a partial or a
 *          different name, and never matches an empty or blank name, typed or expected.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3049 (type the name and hold).
 */
import { typedNameMatches } from "#core/functions/typed-name-matches.function";

describe("typedNameMatches", () => {
  it("matches the exact name", () => {
    expect(typedNameMatches("Acme Corp", "Acme Corp")).toBe(true);
  });

  it("forgives case and spaces at the ends and inside", () => {
    expect(typedNameMatches("  acme   CORP ", "Acme Corp")).toBe(true);
    expect(typedNameMatches("acme\tcorp", "Acme Corp")).toBe(true);
  });

  it("forgives the Unicode form and accents", () => {
    // A precomposed é against e followed by a combining acute accent.
    expect(typedNameMatches("Café", "Café")).toBe(true);
    expect(typedNameMatches("Cafe", "Café")).toBe(true);
    // Full-width letters are their compatibility form.
    expect(typedNameMatches("Ａｃｍｅ", "Acme")).toBe(true);
  });

  it("forgives Arabic short vowels and the tatweel", () => {
    expect(typedNameMatches("محمد", "مُحَمَّد")).toBe(true);
    expect(typedNameMatches("مـحـمـد", "محمد")).toBe(true);
  });

  it("refuses a partial or a different name", () => {
    expect(typedNameMatches("Acme", "Acme Corp")).toBe(false);
    expect(typedNameMatches("Acme Corp.", "Acme Corp")).toBe(false);
    expect(typedNameMatches("Acne Corp", "Acme Corp")).toBe(false);
  });

  it("never matches an empty or blank name", () => {
    expect(typedNameMatches("", "")).toBe(false);
    expect(typedNameMatches("   ", "  ")).toBe(false);
    expect(typedNameMatches("", "Acme")).toBe(false);
    expect(typedNameMatches("Acme", "")).toBe(false);
  });

  it("matches the count of a selection", () => {
    expect(typedNameMatches(" 12 ", "12")).toBe(true);
    expect(typedNameMatches("13", "12")).toBe(false);
  });
});
