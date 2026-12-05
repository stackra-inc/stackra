/**
 * Stackra file contract:
 * Purpose: proves deriveTheme keeps the base with no knobs, leans only the neutral roles and graphite/accent steps to
 *          the neutral knobs (keeping their lightness, the status colours and the brand artwork), replaces the accent
 *          family with an accent whose foreground contrasts most, sets the radius, fonts and name, re-derives every
 *          hex, and refuses a knob that yields an unusable theme; the base's `layout.look` passes through every knob
 *          unchanged and is never added to a base that has none (STA-3194).
 * Boundary: in-memory themes only.
 * Runtime: node
 * Governing contract: ADR 0320 (the Theme Studio); ADR 0022 (test placement).
 */
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { InvalidThemeError } from "#core/errors/invalid-theme.error";
import { contrastRatio } from "#core/functions/contrast-ratio.function";
import { deriveTheme } from "#core/functions/derive-theme.function";
import { oklchToHex } from "#core/functions/oklch-to-hex.function";

describe("deriveTheme", () => {
  it("returns the base's values when no knob is given", () => {
    expect(deriveTheme(STACKRA_THEME, {})).toEqual(STACKRA_THEME);
  });

  it("leans the neutrals to the knobs' hue and chroma and keeps their lightness", () => {
    const theme = deriveTheme(STACKRA_THEME, { neutralHue: 30, neutralChroma: 0.02 });
    expect(theme.colors.surface.dark).toBe("oklch(0.195 0.02 30)");
    expect(theme.colors.surface.hexDark).toBe(oklchToHex("oklch(0.195 0.02 30)"));
    expect(theme.colors.backdrop.light).toBe("oklch(0.158 0.02 30 / 0.4)");
    expect(theme.palette["graphite-700"]?.light).toBe("oklch(0.38 0.02 30)");
  });

  it("keeps the status colours and the brand's artwork colours", () => {
    const theme = deriveTheme(STACKRA_THEME, { neutralHue: 30, neutralChroma: 0.02 });
    expect(theme.colors.danger).toBe(STACKRA_THEME.colors.danger);
    expect(theme.colors["success-foreground"]).toBe(STACKRA_THEME.colors["success-foreground"]);
    expect(theme.palette.steel).toBe(STACKRA_THEME.palette.steel);
    expect(theme.palette.amber).toBe(STACKRA_THEME.palette.amber);
  });

  it("replaces the accent family and gives the accent the foreground that contrasts most", () => {
    const theme = deriveTheme(STACKRA_THEME, { accent: { hue: 250, chroma: 0.15 } });
    expect(theme.colors.accent.light).toBe("oklch(0.546 0.15 250)");
    expect(theme.colors.focus).toEqual(theme.colors.accent);
    expect(theme.palette["accent-hover"]?.light).toBe("oklch(0.496 0.15 250)");
    for (const mode of ["hexLight", "hexDark"] as const) {
      const on = contrastRatio(theme.colors["accent-foreground"][mode], theme.colors.accent[mode]);
      // the label is the base's background or foreground; the other one must not contrast more
      const { background, foreground } = STACKRA_THEME.colors;
      const other =
        theme.colors["accent-foreground"][mode] === background[mode]
          ? foreground[mode]
          : background[mode];
      expect(on).toBeGreaterThanOrEqual(contrastRatio(other, theme.colors.accent[mode]));
    }
  });

  it("sets the radius, the font stacks and the name", () => {
    const theme = deriveTheme(STACKRA_THEME, {
      name: "acme",
      radius: 12,
      fontSans: "system-ui, sans-serif",
      fontArabic: '"Noto Kufi Arabic", system-ui',
    });
    expect(theme.name).toBe("acme");
    expect(theme.radius.base).toBe("12px");
    expect(theme.fontFamily.sans).toBe("system-ui, sans-serif");
    expect(theme.fontFamily.arabic).toBe('"Noto Kufi Arabic", system-ui');
    expect(theme.fontFamily.mono).toBe(STACKRA_THEME.fontFamily.mono);
  });

  it("refuses a knob that yields an unusable theme", () => {
    expect(() => deriveTheme(STACKRA_THEME, { name: "Not Kebab" })).toThrow(InvalidThemeError);
    expect(() => deriveTheme(STACKRA_THEME, { fontSans: "x; } body { color: red" })).toThrow(
      InvalidThemeError,
    );
  });

  // ADR 0501: the shape and size knobs.
  it("sets density, pill controls, lifted fields and the corner shape from the knobs", () => {
    const theme = deriveTheme(STACKRA_THEME, {
      spacing: 3.6,
      pillControls: true,
      fieldStyle: "lifted",
      cornerShape: "squircle",
    });
    expect(theme.layout.spacing).toBe("0.225rem");
    expect(theme.radius.steps["control"]).toBe("var(--radius-pill)");
    expect(theme.layout.fieldBorderWidth).toBe("0px");
    expect(theme.layout.cornerShape).toBe("squircle");
    expect(deriveTheme(theme, { pillControls: false }).radius.steps["control"]).toBeUndefined();
  });

  it("tints the neutrals toward the accent, scales the type, sets the forms radius and each shadow's strength", () => {
    const theme = deriveTheme(STACKRA_THEME, {
      accent: { hue: 40, chroma: 0.15 },
      neutralTint: 1,
      fontScale: 1.25,
      lineHeight: 1.1,
      letterSpacing: 0.01,
      radius: 8,
      formsRadius: 1.5,
      shadows: { surface: "none", overlay: "strong" },
      fieldBorderWidth: 2,
      disabledOpacity: 0.4,
      cursorPointer: false,
      skeleton: "pulse",
      vibrant: true,
      animations: false,
    });
    expect(theme.colors.border.light).toMatch(/ 0\.03 40\)$/);
    expect(theme.typography["body"]?.size).toBe("20px");
    expect(theme.typography["body"]?.letterSpacing).toBe("0.01em");
    expect(theme.typeScale.sizes["sm"]?.lineHeight).toBe("1.571");
    expect(theme.radius.field).toBe("12px");
    expect(theme.shadows.surface).toEqual({ light: "none", dark: "none" });
    expect(theme.layout).toMatchObject({
      fieldBorderWidth: "2px",
      cursor: "default",
      skeleton: "pulse",
      vibrant: true,
      animations: false,
    });
    expect(theme.layout.opacity["disabled"]).toBe("0.4");
  });
});

// Traces to STA-3194 (ADR 0537, the look switch).
describe("deriveTheme layout.look", () => {
  const line = { ...STACKRA_THEME, layout: { ...STACKRA_THEME.layout, look: "line" as const } };

  it("keeps the base's look through every kind of knob", () => {
    for (const knobs of [
      {},
      { name: "acme" },
      { accent: { hue: 250, chroma: 0.15 } },
      { radius: 12, fieldStyle: "lifted" as const, cornerShape: "squircle" as const },
      { fontScale: 1.1, animations: false },
    ])
      expect(deriveTheme(line, knobs).layout.look, JSON.stringify(knobs)).toBe("line");
  });

  it("returns a theme equal to the base when no knob is given, look included", () => {
    expect(deriveTheme(line, {})).toEqual(line);
  });

  it("adds no look to a base that has none", () => {
    for (const knobs of [{}, { radius: 12 }, { cornerShape: "squircle" as const }])
      expect("look" in deriveTheme(STACKRA_THEME, knobs).layout).toBe(false);
  });
});
