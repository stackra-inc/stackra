/**
 * Stackra file contract:
 * Purpose: proves the line-look block of the components layer is empty for a filled theme: written for no theme that
 *          leaves `layout.look` out, says `filled`, or carries a value the schema does not know, and appended to the
 *          layer by `renderWebCss` only for a theme that says `line`. Step 3 builds the switch and no rule group, so a
 *          line theme's block holds whatever `renderLineLookCss` returns and the test follows it as the groups arrive.
 *          The look writes no custom property, so a component that reads only existing variables reads the same
 *          values under either look, and the output is a pure function of the theme, so a server render and a copy of
 *          the same theme on the client write the same stylesheet (STA-3194).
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

// @covers sta-3192:FR-006 sta-3192:P-004
describe("renderLineLookCss", () => {
  it.each([
    ["no look", STACKRA_THEME],
    ["filled", FILLED],
    ["an unknown value", withLook("strata")],
    ["null", withLook(null)],
  ])("writes nothing for %s", (_name, theme) => {
    expect(renderLineLookCss(theme)).toEqual([]);
  });

  it("is a list of rules for a line theme", () => {
    const rules = renderLineLookCss(LINE);
    expect(Array.isArray(rules)).toBe(true);
    for (const rule of rules) expect(typeof rule).toBe("string");
  });
});

// @covers sta-3192:FR-006 sta-3192:P-004
describe("renderWebCss and the look", () => {
  it("writes the same stylesheet for a theme with no look and one that says filled", () => {
    expect(renderWebCss(FILLED)).toBe(renderWebCss(STACKRA_THEME));
  });

  it("writes the same stylesheet for an unknown look as for the filled look", () => {
    expect(renderWebCss(withLook("strata"))).toBe(renderWebCss(STACKRA_THEME));
  });

  it("puts a line theme's rules in the components layer after the filled rules, and none in a filled one", () => {
    const filled = parts(renderWebCss(FILLED)).layer;
    const line = parts(renderWebCss(LINE)).layer;
    expect(line.startsWith(filled)).toBe(true);
    expect(line.slice(filled.length)).toBe(
      renderLineLookCss(LINE).length === 0 ? "" : `\n${renderLineLookCss(LINE).join("\n")}`,
    );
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

  it("writes the same stylesheet on the server as on the client, which holds a copy of the theme", () => {
    const onClient = structuredClone(LINE);
    expect(renderWebCss(onClient)).toBe(renderWebCss(LINE));
    expect(renderWebCss(LINE)).toBe(renderWebCss(LINE));
  });
});
