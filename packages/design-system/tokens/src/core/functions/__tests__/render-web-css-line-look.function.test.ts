/**
 * Stackra file contract:
 * Purpose: proves `renderWebCss` wires the line-look block into the components layer: whatever `renderLineLookCss`
 *          returns is the last thing in the layer of a theme that asks for it, and the layer of a theme that does not
 *          has none of it. The module is mocked to return a sentinel rule for a line theme, so the test fails if the
 *          renderer stops appending the block, appends it elsewhere or appends it for a filled theme. A scoped
 *          stylesheet (the studio's brand presets) writes variables only, so it carries neither a line rule nor the
 *          coarse-pointer block (STA-3194).
 * Boundary: renders in memory with `render-line-look-css` mocked; the real function's gating is proved in
 *           render-line-look-css.function.test.ts.
 * Runtime: node
 * Governing contract: ADR 0537 (decision 5, the line look); ADR 0302; ADR 0022 (test placement).
 */
import type { Theme } from "#contracts/types/theme.type";
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { renderLineLookCss } from "#core/functions/render-line-look-css.function";
import { renderWebCss } from "#core/functions/render-web-css.function";

const { SENTINEL } = vi.hoisted(() => ({
  SENTINEL: "  .line-look-sentinel {\n    color: red;\n  }",
}));

vi.mock("#core/functions/render-line-look-css.function", () => ({
  renderLineLookCss: vi.fn((theme: Theme) => (theme.layout.look === "line" ? [SENTINEL] : [])),
}));

const withLook = (look: "filled" | "line"): Theme => ({
  ...STACKRA_THEME,
  layout: { ...STACKRA_THEME.layout, look },
});

const layerOf = (css: string) => css.split("@layer components {\n")[1]?.split("\n}\n")[0] ?? "";

// Traces to STA-3194 (ADR 0537, the look switch).
describe("renderWebCss wires the line-look block", () => {
  it("ends the components layer of a line theme with what renderLineLookCss returns", () => {
    const line = withLook("line");
    const layer = layerOf(renderWebCss(line));
    expect(renderLineLookCss).toHaveBeenCalledWith(line);
    expect(layer.endsWith(`\n${SENTINEL}`)).toBe(true);
    expect(layer.split(SENTINEL)).toHaveLength(2);
  });

  it("leaves it out of the layer of a filled theme and of one with no look", () => {
    for (const theme of [withLook("filled"), STACKRA_THEME])
      expect(renderWebCss(theme)).not.toContain("line-look-sentinel");
  });

  it("writes neither a line rule nor the coarse-pointer block into a scoped stylesheet", () => {
    for (const theme of [withLook("line"), STACKRA_THEME]) {
      const scoped = renderWebCss(theme, { scope: '[data-preset="x"]' });
      expect(scoped).not.toContain("line-look-sentinel");
      expect(scoped).not.toContain("@layer components");
      expect(scoped).not.toContain("pointer: coarse");
    }
  });
});
