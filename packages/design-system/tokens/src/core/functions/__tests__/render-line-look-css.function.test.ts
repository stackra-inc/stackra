/**
 * Stackra file contract:
 * Purpose: proves the line-look block of the components layer is empty for a filled theme: written for no theme that
 *          leaves `layout.look` out, says `filled`, or carries a value the schema does not know. Step 3 builds the
 *          switch and no rule group, so these tests grow with the groups of STA-3197 and STA-3198. The look writes no
 *          custom property and no rule outside the components layer, so a component that reads only existing
 *          variables reads the same values under either look. That `renderWebCss` appends the block, last in the
 *          layer, is proved in render-web-css-line-look.function.test.ts (STA-3194).
 * Boundary: renders in memory; the stackra theme with a look set is the only input.
 * Runtime: node
 * Governing contract: ADR 0537 (decision 5, the line look); ADR 0302; ADR 0022 (test placement).
 */
import type { Theme } from "#contracts/types/theme.type";
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { renderLineLookCss } from "#core/functions/render-line-look-css.function";
import { renderWebCss } from "#core/functions/render-web-css.function";
import { themeVariables } from "#core/functions/theme-variables.function";

const withLook = (look: unknown): Theme =>
  ({ ...STACKRA_THEME, layout: { ...STACKRA_THEME.layout, look } }) as Theme;

const FILLED = withLook("filled");
const LINE = withLook("line");

/** The components layer of a stylesheet, and everything outside it. */
const parts = (css: string) => {
  const [before = "", rest = ""] = css.split("@layer components {\n");
  const [layer = "", after = ""] = rest.split("\n}\n");
  return { before, layer, after };
};

// @covers sta-3192:FR-006
describe("renderLineLookCss", () => {
  it.each([
    ["no look", STACKRA_THEME],
    ["filled", FILLED],
    ["an unknown value", withLook("strata")],
    ["null", withLook(null)],
  ])("writes nothing for %s", (_name, theme) => {
    expect(renderLineLookCss(theme)).toEqual([]);
  });
});

// @covers sta-3192:FR-006
describe("renderWebCss and the look", () => {
  it("writes the same stylesheet for a theme with no look and one that says filled", () => {
    expect(renderWebCss(FILLED)).toBe(renderWebCss(STACKRA_THEME));
  });

  it("writes the same stylesheet for an unknown look as for the filled look", () => {
    expect(renderWebCss(withLook("strata"))).toBe(renderWebCss(STACKRA_THEME));
  });

  it("changes nothing outside the components layer for a line theme", () => {
    const filled = parts(renderWebCss(FILLED));
    const line = parts(renderWebCss(LINE));
    expect(line.before).toBe(filled.before);
    expect(line.after).toBe(filled.after);
  });

  it("writes no custom property for the look, so no component can read a new variable", () => {
    expect(themeVariables(LINE)).toEqual(themeVariables(FILLED));
    expect(renderWebCss(LINE)).not.toMatch(/--look\b/);
  });
});
