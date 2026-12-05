/**
 * Stackra file contract:
 * Purpose: proves every vendored brand layer builds into a usable theme that renders as web CSS, and that the
 *          builder derives the accent's palette steps the layer leaves out and keeps the ones it sets, that the
 *          inspired-by presets pass every contrast pair, and that the Strata pick builds into `STRATA_THEME` itself.
 * Boundary: pure; no DOM.
 * Runtime: browser
 * Governing contract: ADR 0340; ADR 0022 (test placement).
 */
import {
  checkTheme,
  renderWebCss,
  STACKRA_THEME,
  STRATA_CONTRAST_PAIRS,
  STRATA_THEME,
} from "@stackra/tokens";

import { BRAND_THEMES, buildBrandTheme } from "#src/constants/brand-themes";

describe("buildBrandTheme", () => {
  it.each(BRAND_THEMES.map((brand) => [brand.id, brand] as const))("builds %s", (_, brand) => {
    const theme = buildBrandTheme(brand.layer);
    expect(renderWebCss(theme)).toContain("--accent");
  });

  it("derives the accent's palette from the layer, not the base's steel", () => {
    const figentra = BRAND_THEMES.find(({ id }) => id === "figentra");
    const theme = buildBrandTheme(figentra?.layer);
    expect(theme.palette).not.toEqual(STACKRA_THEME.palette);
  });

  it("keeps the accent steps a layer sets", () => {
    const commerce = BRAND_THEMES.find(({ id }) => id === "commerce");
    const layer = commerce?.layer as {
      changes: { palette: { "accent-hover": { light: string } } };
    };
    expect(buildBrandTheme(layer).palette["accent-hover"]?.light).toBe(
      layer.changes.palette["accent-hover"].light,
    );
  });

  it.each(["medusa", "linear"])("draws the %s-inspired preset at WCAG AA in both schemes", (id) => {
    const preset = BRAND_THEMES.find((brand) => brand.id === id);
    expect(checkTheme(buildBrandTheme(preset?.layer)).map(({ detail }) => detail)).toEqual([]);
  });

  // Traces to STA-3196 (ADR 0537, the Strata theme).
  describe("the Strata pick", () => {
    const strata = BRAND_THEMES.find(({ id }) => id === "strata");
    const theme = buildBrandTheme(strata?.layer);

    it("is offered after Stackra's own picks and leaves the default alone", () => {
      expect(strata).toBeDefined();
      expect(BRAND_THEMES[0]?.id).toBe("stackra");
      expect(strata?.css).toBeUndefined();
    });

    it("builds into the Strata theme the package ships, part by part", () => {
      expect(theme.name).toBe("strata");
      for (const part of [
        "colors",
        "typography",
        "typeScale",
        "layout",
        "radius",
        "shadows",
        "motion",
        "animation",
        "materials",
        "accessibility",
      ] as const)
        expect(theme[part], part).toEqual(STRATA_THEME[part]);
    });

    it("keeps every palette role of Strata, deriving only the status hovers the package leaves to the stylesheet", () => {
      for (const [role, token] of Object.entries(STRATA_THEME.palette))
        expect(theme.palette[role], role).toEqual(token);
    });

    it("keeps the line look, which the stackra theme does not set", () => {
      expect(theme.layout.look).toBe("line");
      expect(STACKRA_THEME.layout.look).toBeUndefined();
    });

    it("holds every Strata contrast pair in light and dark", () => {
      expect(checkTheme(theme, STRATA_CONTRAST_PAIRS).map(({ detail }) => detail)).toEqual([]);
    });
  });

  it("refuses a layer that is not a theme", () => {
    expect(() => buildBrandTheme({ format: "nope" })).toThrow();
  });
});
