/**
 * Stackra file contract:
 * Purpose: proves `surfaceVariables` writes the surface ladder and the feedback family of a theme in each scheme: on the
 *          web as aliases of the theme's own properties (`--ground: var(--background)`), the hovered row as a mix of the
 *          chosen row's colour into the surface; on native with the `selection` region written as its role and HeroUI's
 *          soft steps as their `color-mix` for that scheme; a theme's own `surfaces` and `feedback` win; and both
 *          stylesheets carry every property in both schemes and register it as a colour (STA-3748).
 * Boundary: renders in memory.
 * Runtime: node
 * Governing contract: ADR 0302; ADR 0022 (test placement); STA-3748.
 */
import type { Theme } from "#contracts/types/theme.type";
import { FEEDBACK_FAMILY } from "#core/constants/feedback-family.constant";
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { STRATA_THEME } from "#core/constants/strata-theme.constant";
import { SURFACE_LADDER } from "#core/constants/surface-ladder.constant";
import { SURFACE_VARIABLE_NAMES } from "#core/constants/surface-variable-names.constant";
import { renderNativeCss } from "#core/functions/render-native-css.function";
import { renderWebCss } from "#core/functions/render-web-css.function";
import { surfaceVariables } from "#core/functions/surface-variables.function";

// Traces to STA-3748 (the surface ladder and the feedback family as theme defaults).
describe("surfaceVariables", () => {
  it("writes every ladder and family property, in order, in both schemes", () => {
    for (const mode of ["light", "dark"] as const)
      expect(Object.keys(surfaceVariables(STACKRA_THEME, mode))).toEqual(
        SURFACE_VARIABLE_NAMES.map((name) => `--${name}`),
      );
    expect(SURFACE_VARIABLE_NAMES).toHaveLength(6 + 6 * 4);
  });

  it("aliases the theme's own properties on the web, so no colour changes", () => {
    const web = surfaceVariables(STACKRA_THEME, "light");
    expect(web).toMatchObject({
      "--ground": "var(--background)",
      "--surface-edge": "var(--border)",
      "--surface-hairline": "var(--separator)",
      "--surface-row-hover": "color-mix(in oklab, var(--selection) 45%, var(--surface))",
      "--surface-row-selected": "var(--selection)",
      "--surface-row-pressed": "var(--selection)",
      "--feedback-neutral": "var(--foreground)",
      "--feedback-neutral-fill": "var(--default-soft)",
      "--feedback-success": "var(--success-soft-foreground)",
      "--feedback-success-text": "var(--success-soft-foreground)",
      "--feedback-success-fill": "var(--success-soft)",
      "--feedback-success-edge": "var(--success)",
      "--feedback-ai": "var(--assistant-name)",
      "--feedback-ai-edge": "var(--assistant-glow-mid)",
      "--feedback-loading": "var(--muted)",
    });
    expect(surfaceVariables(STACKRA_THEME, "dark")).toEqual(web);
  });

  it("resolves regions and HeroUI's soft steps on native, per scheme", () => {
    const light = surfaceVariables(STACKRA_THEME, "light", "native");
    const dark = surfaceVariables(STACKRA_THEME, "dark", "native");
    // The stackra theme's selection region is the accent's soft tone; Strata's a neutral step.
    expect(light["--surface-row-selected"]).toBe("var(--accent-soft)");
    expect(surfaceVariables(STRATA_THEME, "light", "native")["--surface-row-selected"]).toBe(
      "var(--surface-secondary)",
    );
    expect(light["--feedback-success-fill"]).toBe(
      "color-mix(in oklab, var(--success) 15%, transparent 85%)",
    );
    expect(dark["--feedback-success-fill"]).toBe(
      "color-mix(in oklab, var(--success) 12%, transparent 88%)",
    );
    expect(light["--feedback-neutral-fill"]).toBe(
      "color-mix(in oklab, var(--default) 50%, transparent 50%)",
    );
    expect(light["--feedback-ai"]).toBe("var(--assistant-name)");
  });

  it("takes a theme's own ladder and family", () => {
    const theme: Theme = {
      ...STACKRA_THEME,
      surfaces: { ...SURFACE_LADDER, ground: "surface-secondary" },
      feedback: { ...FEEDBACK_FAMILY, ai: { ...FEEDBACK_FAMILY.ai, edge: "accent" } },
    };
    expect(surfaceVariables(theme, "light")["--ground"]).toBe("var(--surface-secondary)");
    expect(surfaceVariables(theme, "light")["--feedback-ai-edge"]).toBe("var(--accent)");
  });

  it("puts them in both colour blocks of each stylesheet and registers them as colours", () => {
    const web = renderWebCss(STACKRA_THEME);
    const native = renderNativeCss(STACKRA_THEME);
    for (const name of SURFACE_VARIABLE_NAMES) {
      expect(web, name).toContain(`  --color-${name}: var(--${name});`);
      expect(native, name).toContain(`  --color-${name}: var(--${name});`);
      expect(web.split(`  --${name}: `), name).toHaveLength(3);
      expect(native.split(`      --${name}: `), name).toHaveLength(3);
    }
    // A scoped stylesheet repaints its section's ladder too.
    expect(renderWebCss(STACKRA_THEME, { scope: '[data-preset="x"]' })).toContain(
      "  --ground: var(--background);",
    );
  });
});
