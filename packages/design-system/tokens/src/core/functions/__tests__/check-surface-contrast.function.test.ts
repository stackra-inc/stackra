/**
 * Stackra file contract:
 * Purpose: the contrast tests of the surface ladder and the feedback family (STA-3748), on the theme defaults in light
 *          and dark: the stackra and Strata themes hold every pair `checkSurfaceContrast` measures (text 4.5:1 on the ground, a
 *          surface and each row tint; the focus ring 3:1; each feedback status's text 4.5:1 and mark 3:1 on a surface,
 *          its fill and the overlay), a theme whose muted text drops under 4.5:1 or whose ladder names a colour nothing
 *          paints is reported, and the ladder's decorative steps are pinned to their measured figures, so a palette
 *          change that moves an edge, a hairline or a row tint fails here and has to be argued.
 * Boundary: measures in memory. A pinned figure changes only with the palette that moves it: measure it again with
 *           `surfaceFigures` and update it in the same change, saying why.
 * Runtime: node
 * Governing contract: ADR 0340 (decision 4: check what is painted); WCAG 2.2 SC 1.4.3 and 1.4.11; STA-3748.
 */
import type { Theme } from "#contracts/types/theme.type";
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { STRATA_THEME } from "#core/constants/strata-theme.constant";
import { SURFACE_LADDER } from "#core/constants/surface-ladder.constant";
import { checkSurfaceContrast } from "#core/functions/check-surface-contrast.function";
import { oklchColour } from "#core/functions/oklch-colour.function";
import { stackedRatio } from "#core/functions/stacked-ratio.function";
import { surfaceFigures } from "#core/functions/surface-figures.function";

/**
 * The ladder's measured steps (contrast ratios), per theme and scheme: the ground to a surface, the edge on a surface
 * and on the ground, the hairline on a surface, and the hovered, chosen and pressed row on a surface. Decorative: the
 * edge carries the separation, never colour alone.
 */
const FIGURES = {
  stackra: {
    light: [1.0848, 1.4145, 1.3039, 1.2647, 1.082, 1.1893, 1.1893],
    dark: [1.0644, 1.6198, 1.7241, 1.2182, 1.1045, 1.2982, 1.2982],
  },
  strata: {
    light: [1.0444, 1.3077, 1.2521, 1.1937, 1.0438, 1.0916, 1.0916],
    dark: [1.0182, 1.2075, 1.2295, 1.0766, 1.0119, 1.0353, 1.0353],
  },
} as const;

const KEYS = [
  "groundToSurface",
  "edgeOnSurface",
  "edgeOnGround",
  "hairlineOnSurface",
  "rowHoverOnSurface",
  "rowSelectedOnSurface",
  "rowPressedOnSurface",
] as const;

// Traces to STA-3748 (contrast tests on the theme defaults, light and dark).
describe("checkSurfaceContrast", () => {
  it.each([STACKRA_THEME, STRATA_THEME])(
    "holds every pair of the $name theme in light and dark",
    (theme) => {
      expect(checkSurfaceContrast(theme)).toEqual([]);
    },
  );

  it("measures a fill as painted: on the surface, over the page ground", () => {
    const onFill = stackedRatio(
      STACKRA_THEME,
      "warning-soft-foreground",
      ["warning-soft", "surface", "background"],
      "light",
    );
    expect(onFill).toBeGreaterThan(4.5);
    // The chosen row keeps muted text readable: the row-tint rule of the ladder.
    expect(
      stackedRatio(STACKRA_THEME, "muted", ["selection", "surface", "background"], "light"),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("reports muted text under 4.5:1 and a ladder colour nothing paints", () => {
    const theme: Theme = {
      ...STACKRA_THEME,
      colors: {
        ...STACKRA_THEME.colors,
        muted: oklchColour("oklch(0.75 0.01 250)", "oklch(0.72 0.008 250)"),
      },
      surfaces: { ...SURFACE_LADDER, rowPressed: "no-such-colour" },
    };
    const findings = checkSurfaceContrast(theme);
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "contrast_too_low", path: "muted", mode: "light" }),
    );
    expect(findings).not.toContainEqual(
      expect.objectContaining({ code: "contrast_too_low", path: "muted", mode: "dark" }),
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "colour_not_measurable", mode: "light" }),
    );
  });
});

/** The themes whose figures are pinned, by name. */
const THEMES = { stackra: STACKRA_THEME, strata: STRATA_THEME } as const;

describe("surfaceFigures, pinned", () => {
  it.each([
    ["stackra", "light"],
    ["stackra", "dark"],
    ["strata", "light"],
    ["strata", "dark"],
  ] as const)("keeps the %s ladder's steps in %s where they were measured", (name, mode) => {
    const figures = surfaceFigures(THEMES[name], mode);
    const pinned = FIGURES[name][mode];
    KEYS.forEach((key, index) => expect(figures[key], key).toBeCloseTo(pinned[index] ?? 0, 2));
    // Hairlines and edges stay decorative and quieter than a control's 3:1.
    for (const key of KEYS) expect(figures[key], key).toBeLessThan(3);
  });
});
