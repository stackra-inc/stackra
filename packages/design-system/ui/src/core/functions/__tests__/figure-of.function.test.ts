/**
 * Stackra file contract:
 * Purpose: proves `figureOf` allows a break between a currency (or unit) and its amount, in either order, and nowhere
 *          inside an amount, and works the widths out as an upper estimate that is never under 1.
 * Boundary: pure function, no DOM.
 * Runtime: node
 * Governing contract: ADR 0307 (decision 15); ADR 0022 (test placement); STA-3065.
 */
// Traces to STA-3065 (ADR 0307 decision 18, as amended on 2026-12-03).
import { figureOf } from "#core/functions/figure-of.function";

describe("figureOf", () => {
  it("turns the no-break space after a currency code into an ordinary one", () => {
    expect(figureOf("AED 4,106,489.85").text).toBe("AED 4,106,489.85");
    expect(figureOf("USD 12.00").text).toBe("USD 12.00");
  });

  it("does the same for a currency written after its amount, with or without bidi marks", () => {
    expect(figureOf("4,106,489.85 د.إ.").text).toBe("4,106,489.85 د.إ.");
    expect(figureOf("‏4,106,489.85 د.إ.‏").text).toBe("‏4,106,489.85 د.إ.‏");
    // A unit after an amount is not a currency, so its no-break space stays (as the next case also holds).
    expect(figureOf("12\u00A0km").text).toBe("12\u00A0km");
  });

  it("converts only the space beside a currency: a unit, a word or a percent sign keeps its no-break space", () => {
    expect(figureOf("3\u00A0of\u00A05").text).toBe("3\u00A0of\u00A05");
    expect(figureOf("98,4\u00A0%").text).toBe("98,4\u00A0%");
    expect(figureOf("12\u00A0km").text).toBe("12\u00A0km");
    expect(figureOf("5\u00A0من\u00A010").text).toBe("5\u00A0من\u00A010");
    // Only the one beside the currency, of several: French groups with narrow no-break spaces.
    expect(figureOf("4\u202F106\u202F489,85\u00A0€").text).toBe("4\u202F106\u202F489,85 €");
    expect(figureOf("AED\u202F4,106").text).toBe("AED 4,106");
  });

  it("gives the widths of an empty text, and no error, for a value that is not a string", () => {
    for (const value of [null, undefined]) {
      expect(figureOf(value)).toEqual({ text: "", whole: 1, run: 1 });
    }
  });

  it("leaves a no-break space or narrow no-break space between digits alone", () => {
    expect(figureOf("4 106 489,85").text).toBe("4 106 489,85");
    expect(figureOf("4 106 489").text).toBe("4 106 489");
  });

  it("leaves a text with no such space as it is", () => {
    expect(figureOf("98.4%").text).toBe("98.4%");
    expect(figureOf("AED 86.20").text).toBe("AED 86.20");
    expect(figureOf("").text).toBe("");
  });

  it("works the whole text's width and its widest piece's, the amount, in em", () => {
    const money = figureOf("AED 4,106,489.85");
    // The amount is nine digits and three separators: 9 x 0.62 + 3 x 0.3 em, rounded up.
    expect(money.run).toBeCloseTo(6.48, 2);
    expect(money.whole).toBeGreaterThan(money.run);
    expect(figureOf("1,204").whole).toBe(figureOf("1,204").run);
  });

  it("estimates over the font's width, never under it", () => {
    // Measured in Geist Semibold at 30px: this amount is 6.05em wide (6.29em without the metric tracking).
    expect(figureOf("4,106,489.85").run).toBeGreaterThanOrEqual(6.29);
  });

  it("is never under 1, so a width divided by it is always a number", () => {
    expect(figureOf("").whole).toBe(1);
    expect(figureOf("").run).toBe(1);
    expect(figureOf("1").run).toBe(1);
  });

  it("counts Arabic-Indic digits like Latin ones, and ignores bidi marks", () => {
    expect(figureOf("‏٤٬١٠٦٬٤٨٩٫٨٥").run).toBeCloseTo(figureOf("4,106,489.85").run, 2);
  });
});
