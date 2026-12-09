/**
 * Stackra file contract:
 * Purpose: proves the Strata theme carries ADR 0537 (STA-3192, step 4, STA-3196):
 *          - Its colours equal a frozen in-code snapshot of the ADR's colour table, and what the ADR leaves out keeps
 *            the stackra theme's value (status colours, the steel accent and its steps, the link, the signal, the
 *            champagne core of ADR 0520, the banners and the charts); a change to any colour changes the snapshot on
 *            purpose.
 *          - Every pair in `STRATA_CONTRAST_PAIRS` holds in both schemes over the five grounds, as painted, and the
 *            ratios the ADR records (decision 3) are the ones the code computes.
 *          - The theme sets the line look, defines `label-foreground` and the four action roles in its palette, puts
 *            `focus` on `core-strong`, and makes `accent-soft` and `selection` neutral surfaces.
 *          - Shape, size, type and motion are ADR 0537 decisions 4 and 6 at source: corners through `radius.steps`,
 *            control heights through the height tokens, the type scale, durations of 120 to 160 ms, `ease-out`, and
 *            critically damped springs that settle without a bounce.
 *          - The native form takes Strata's colours, corners and motion and keeps the stackra theme's native type
 *            sizes, control heights and touch target (ADR 0537 decision 9).
 *          - The two stylesheets equal their committed files byte for byte; `vitest run -u` writes them. An app's
 *            `@stackra/tokens/themes/strata/{web,native}.css` import resolves to them through the package exports.
 * Boundary: in-memory themes and the generated stylesheets in assets/public/themes/strata; contrast is computed from
 *          the oklch values through sRGB, as the package's own `oklchToHex` and `contrastRatio` do.
 * Runtime: node
 * Governing contract: ADR 0537 (decisions 2, 3, 4, 6 and 9); ADR 0520 (the champagne core stays at its values); ADR
 *          0501 (tokens v2); ADR 0022 (test placement).
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

import type { ColorToken } from "#contracts/types/color-token.type";
import { STRATA_CONTRAST_PAIRS } from "#core/constants/strata-contrast-pairs.constant";
import { InvalidThemeError } from "#core/errors/invalid-theme.error";
import { STRATA_NATIVE_THEME } from "#core/constants/strata-native-theme.constant";
import { STRATA_THEME } from "#core/constants/strata-theme.constant";
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { checkTheme } from "#core/functions/check-theme.function";
import { defineTheme } from "#core/functions/define-theme.function";
import { nativeTokens } from "#core/functions/native-tokens.function";
import { oklchToHex } from "#core/functions/oklch-to-hex.function";
import { pairRatio } from "#core/functions/pair-ratio.function";
import { renderNativeCss } from "#core/functions/render-native-css.function";
import { renderWebCss } from "#core/functions/render-web-css.function";
import { springCurve } from "#core/functions/spring-curve.function";

const web = renderWebCss(STRATA_THEME);
const native = renderNativeCss(STRATA_NATIVE_THEME);
const stackraNative = renderNativeCss(STACKRA_THEME);

const blockOf = (css: string, selector: string) =>
  css.split(`${selector} {\n`)[1]?.split("\n}")[0] ?? "";
const LIGHT = ':root,\n[data-theme="light"]';
const DARK = '.dark,\n[data-theme="dark"]';
const variantOf = (css: string, mode: "light" | "dark") =>
  css.split(`    @variant ${mode} {\n`)[1]?.split("\n    }")[0] ?? "";
/** The value a native variant gives one variable, as written. */
const valueIn = (block: string, name: string) =>
  block.match(new RegExp(`^ {6}--${name}: (.+);$`, "m"))?.[1] ?? "";

const tokenOf = (name: string): ColorToken | undefined =>
  (STRATA_THEME.colors as Readonly<Record<string, ColorToken>>)[name] ?? STRATA_THEME.palette[name];

/** The five grounds text and marks sit on (ADR 0537 decision 3). */
const GROUNDS = ["background", "surface", "surface-secondary", "surface-tertiary", "overlay"];

/** The champagne core of ADR 0520 (brand rules §39), which Strata keeps at its values (ADR 0537 decision 2). */
const CORE = ["core", "core-strong", "core-hover", "core-pressed", "core-soft", "core-foreground"];

/** The new palette roles of ADR 0537 decision 2. */
const ACTION = ["action", "action-hover", "action-pressed", "action-foreground"];

/**
 * Every colour of the Strata theme, light then dark, frozen: ADR 0537 decision 2's table, and, for what the table
 * leaves out, the stackra theme's values (decision 2: "Values not listed keep the stackra theme's"). One reading of the
 * table is recorded under STA-3196: `segment` is white in light, as in the design kit commit 5e9015f, so the
 * selected segment stands off its `default` track.
 */
const SNAPSHOT: Readonly<
  Record<"colors" | "palette", Readonly<Record<string, readonly [string, string]>>>
> = {
  colors: {
    background: ["oklch(0.985 0.002 100)", "oklch(0 0 0)"],
    foreground: ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    surface: ["oklch(1 0 0)", "oklch(0.1 0.002 95)"],
    "surface-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    "surface-secondary": ["oklch(0.97 0.003 100)", "oklch(0.14 0.003 95)"],
    "surface-secondary-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    "surface-tertiary": ["oklch(0.95 0.003 100)", "oklch(0.18 0.004 95)"],
    "surface-tertiary-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    overlay: ["oklch(1 0 0)", "oklch(0.135 0.003 95)"],
    "overlay-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    muted: ["oklch(0.46 0.01 250)", "oklch(0.71 0.006 95)"],
    default: ["oklch(0.95 0.003 100)", "oklch(0.18 0.004 95)"],
    "default-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    accent: ["oklch(0.546 0.03 252)", "oklch(0.77 0.03 252)"],
    "accent-foreground": ["oklch(0.972 0.004 122)", "oklch(0.158 0.005 248)"],
    success: ["oklch(0.5 0.13 135)", "oklch(0.72 0.15 135)"],
    "success-foreground": ["oklch(1 0 0)", "oklch(0.158 0.005 248)"],
    warning: ["oklch(0.55 0.15 47)", "oklch(0.72 0.17 47)"],
    "warning-foreground": ["oklch(1 0 0)", "oklch(0.158 0.005 248)"],
    danger: ["oklch(0.45 0.17 24)", "oklch(0.66 0.2 22)"],
    "danger-foreground": ["oklch(1 0 0)", "oklch(0.158 0.005 248)"],
    "field-background": ["oklch(1 0 0)", "transparent"],
    "field-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    "field-placeholder": ["oklch(0.5 0.01 250)", "oklch(0.61 0.006 95)"],
    "field-border": ["oklch(0.6 0.008 250)", "oklch(0.5 0.006 95)"],
    segment: ["oklch(1 0 0)", "oklch(0.18 0.004 95)"],
    "segment-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    border: ["oklch(0.91 0.004 100)", "oklch(0.225 0.005 95)"],
    separator: ["oklch(0.94 0.003 100)", "oklch(0.17 0.004 95)"],
    focus: ["oklch(0.41 0.08 85)", "oklch(0.88 0.055 96)"],
    link: ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    backdrop: ["oklch(0.158 0.005 248 / 0.4)", "oklch(0 0 0 / 0.7)"],
  },
  palette: {
    amber: ["oklch(0.83 0.15 82)", "oklch(0.83 0.15 82)"],
    ink: ["oklch(0.158 0.005 248)", "oklch(0.158 0.005 248)"],
    paper: ["oklch(0.972 0.004 122)", "oklch(0.972 0.004 122)"],
    white: ["oklch(1 0 0)", "oklch(1 0 0)"],
    steel: ["oklch(0.931 0.012 248)", "oklch(0.931 0.012 248)"],
    "steel-deep": ["oklch(0.24 0.015 248.4)", "oklch(0.24 0.015 248.4)"],
    "stk-tile": ["oklch(1 0 89.9)", "oklch(0.234 0.007 258.4)"],
    "stk-tile-line": ["oklch(0.839 0.007 124.5)", "oklch(0.35 0.009 248.1)"],
    "stk-ink": ["oklch(0.24 0.015 248.4)", "oklch(0.931 0.012 248)"],
    "graphite-100": ["oklch(0.925 0.006 248)", "oklch(0.925 0.006 248)"],
    "graphite-200": ["oklch(0.87 0.007 248)", "oklch(0.87 0.007 248)"],
    "graphite-300": ["oklch(0.8 0.008 248)", "oklch(0.8 0.008 248)"],
    "graphite-700": ["oklch(0.38 0.009 248)", "oklch(0.38 0.009 248)"],
    "graphite-800": ["oklch(0.3 0.009 248)", "oklch(0.3 0.009 248)"],
    "graphite-900": ["oklch(0.265 0.008 248)", "oklch(0.265 0.008 248)"],
    "accent-hover": ["oklch(0.5 0.03 252)", "oklch(0.72 0.03 252)"],
    "accent-pressed": ["oklch(0.45 0.03 252)", "oklch(0.67 0.03 252)"],
    "accent-soft": ["oklch(0.965 0.004 100)", "oklch(0.14 0.003 95)"],
    "accent-soft-foreground": ["oklch(0.158 0.005 248)", "oklch(0.96 0.004 122)"],
    "label-foreground": ["oklch(0.5 0.01 250)", "oklch(0.61 0.006 95)"],
    action: ["oklch(0.158 0.005 248)", "oklch(0.88 0.055 96)"],
    "action-hover": ["oklch(0.26 0.006 248)", "oklch(0.83 0.055 96)"],
    "action-pressed": ["oklch(0.34 0.006 248)", "oklch(0.78 0.052 96)"],
    "action-foreground": ["oklch(0.985 0.002 100)", "oklch(0 0 0)"],
    core: ["oklch(0.63 0.085 85)", "oklch(0.88 0.055 96)"],
    "core-strong": ["oklch(0.41 0.08 85)", "oklch(0.88 0.055 96)"],
    "core-hover": ["oklch(0.37 0.074 85)", "oklch(0.83 0.055 96)"],
    "core-pressed": ["oklch(0.33 0.066 85)", "oklch(0.78 0.052 96)"],
    "core-soft": ["oklch(0.95 0.02 85)", "oklch(0.29 0.02 96)"],
    "core-foreground": ["oklch(0.972 0.004 122)", "oklch(0.158 0.005 248)"],
    signal: ["oklch(0.158 0.005 248)", "oklch(0.972 0.004 122)"],
    "signal-foreground": ["oklch(0.972 0.004 122)", "oklch(0.158 0.005 248)"],
    "amber-strong": ["oklch(0.47 0.095 75)", "oklch(0.83 0.15 82)"],
    "warning-hover": ["oklch(0.5 0.15 47)", "oklch(0.67 0.17 47)"],
    "banner-sandbox": ["oklch(0.5 0.08 190)", "oklch(0.72 0.11 190)"],
    "banner-sandbox-foreground": ["oklch(1 0 0)", "oklch(0.158 0.005 248)"],
    "banner-staging": ["oklch(0.5 0.16 300)", "oklch(0.72 0.13 300)"],
    "banner-staging-foreground": ["oklch(1 0 0)", "oklch(0.158 0.005 248)"],
    "banner-acting-as": ["oklch(0.5 0.17 350)", "oklch(0.72 0.15 350)"],
    "banner-acting-as-foreground": ["oklch(1 0 0)", "oklch(0.158 0.005 248)"],
    "chart-1": ["oklch(0.5 0.13 252)", "oklch(0.7 0.12 252)"],
    "chart-2": ["oklch(0.64 0.11 185)", "oklch(0.86 0.11 185)"],
    "chart-3": ["oklch(0.4 0.15 300)", "oklch(0.6 0.17 300)"],
    "chart-4": ["oklch(0.65 0.15 55)", "oklch(0.8 0.14 60)"],
    "chart-5": ["oklch(0.54 0.18 355)", "oklch(0.68 0.17 355)"],
    "assistant-glow-start": ["oklch(0.915 0.02 252)", "oklch(0.423 0.04 252)"],
    "assistant-glow-mid": ["oklch(0.661 0.06 252)", "oklch(0.661 0.06 252)"],
    "assistant-glow-end": ["oklch(0.423 0.04 252)", "oklch(0.756 0.06 252)"],
    "assistant-shimmer": ["oklch(0.986 0.004 252)", "oklch(0.756 0.06 252)"],
    "assistant-mark": ["oklch(0.661 0.06 252)", "oklch(0.661 0.06 252)"],
    "assistant-mark-glyph": ["oklch(0.229 0.015 252)", "oklch(0.229 0.015 252)"],
    "assistant-name": ["oklch(0.423 0.04 252)", "oklch(0.756 0.06 252)"],
  },
};

/** The colours ADR 0537 decision 2 changes or adds; every other colour keeps the stackra theme's value. */
const SET_BY_STRATA = new Set([
  "background",
  "foreground",
  "surface",
  "surface-foreground",
  "surface-secondary",
  "surface-secondary-foreground",
  "surface-tertiary",
  "surface-tertiary-foreground",
  "overlay",
  "overlay-foreground",
  "muted",
  "default",
  "default-foreground",
  "field-background",
  "field-foreground",
  "field-placeholder",
  "field-border",
  "segment",
  "segment-foreground",
  "border",
  "separator",
  "focus",
  "link",
  "backdrop",
  "accent-soft",
  "accent-soft-foreground",
  "label-foreground",
  ...ACTION,
]);

/** The ratio of a pair in one scheme, as painted. */
const ratio = (fg: string, bg: string, mode: "light" | "dark") => {
  // `pairRatio` measures the pair and never reads `min`; the type only takes a WCAG minimum, so 3 stands in.
  const value = pairRatio(STRATA_THEME, { fg, bg, min: 3 }, mode);
  if (value === undefined) throw new Error(`${fg} on ${bg} cannot be measured in ${mode}`);
  return value;
};

/** The lowest and highest ratio of `fg` over the five grounds in one scheme. */
const range = (fg: string, mode: "light" | "dark"): [number, number] => {
  const all = GROUNDS.map((ground) => ratio(fg, ground, mode));
  return [Math.min(...all), Math.max(...all)];
};

const style = (name: string) => {
  const token = STRATA_THEME.typography[name];
  return token && [token.size, token.lineHeight, token.weight, token.letterSpacing, token.family];
};

/** Whether the pairs hold `fg` on `bg` at exactly `min`. */
const has = (fg: string, bg: string, min: number) =>
  STRATA_CONTRAST_PAIRS.some((pair) => pair.fg === fg && pair.bg === bg && pair.min === min);

/** A range to within 0.05 of the one ADR 0537 records. */
const near = (actual: [number, number], expected: [number, number]) => {
  expect(actual[0]).toBeCloseTo(expected[0], 1);
  expect(actual[1]).toBeCloseTo(expected[1], 1);
};

/** The blocks of a native stylesheet that restyle HeroUI Native's text classes and the Arabic twins. */
const typeBlocks = (css: string) =>
  css.split("\n\n").filter((block) => /^\.(text__root--type-|type-)/.test(block));

/** The lines of a stylesheet that declare a property starting with `prefix`. */
const lines = (css: string, prefix: string) =>
  css.split("\n").filter((line) => line.trimStart().startsWith(prefix));

// Traces to STA-3196 (ADR 0537, the Strata theme).
describe("STRATA_THEME", () => {
  it("is named strata and is not the default theme", () => {
    expect(STRATA_THEME.name).toBe("strata");
    expect(STRATA_THEME).not.toBe(STACKRA_THEME);
    expect(defineTheme(STRATA_THEME)).toBe(STRATA_THEME);
  });

  it("sets the line look and leaves the stackra theme on the filled look", () => {
    expect(STRATA_THEME.layout.look).toBe("line");
    expect(STACKRA_THEME.layout.look).toBeUndefined();
  });

  it("holds every colour to the frozen snapshot", () => {
    for (const group of ["colors", "palette"] as const)
      expect(
        Object.fromEntries(
          Object.entries(STRATA_THEME[group]).map(([name, token]) => [
            name,
            [token.light, token.dark],
          ]),
        ),
        group,
      ).toEqual(SNAPSHOT[group]);
  });

  it("keeps the stackra theme's value for every colour ADR 0537 does not set", () => {
    const kept: string[] = [];
    for (const group of ["colors", "palette"] as const)
      for (const [name, token] of Object.entries(STRATA_THEME[group])) {
        if (SET_BY_STRATA.has(name)) continue;
        const other = (
          group === "colors"
            ? (STACKRA_THEME.colors as Readonly<Record<string, ColorToken>>)[name]
            : STACKRA_THEME.palette[name]
        ) as ColorToken | undefined;
        expect(token, name).toEqual(other);
        kept.push(name);
      }
    // Everything the stackra theme defines is either set by Strata or kept: nothing is dropped.
    for (const group of ["colors", "palette"] as const)
      for (const name of Object.keys(STACKRA_THEME[group]))
        expect(name in STRATA_THEME[group], name).toBe(true);
    expect(kept.length).toBeGreaterThan(40);
  });

  it("derives every hex from its oklch value", () => {
    for (const [name, token] of Object.entries({
      ...STRATA_THEME.colors,
      ...STRATA_THEME.palette,
    }))
      expect([token.hexLight, token.hexDark], name).toEqual([
        token.light === "transparent" ? "#00000000" : oklchToHex(token.light),
        token.dark === "transparent" ? "#00000000" : oklchToHex(token.dark),
      ]);
    // The hex ADR 0537 decision 2 names for the focus ring, and the ink and champagne of the main action.
    expect(tokenOf("focus")).toMatchObject({ hexLight: "#5E4608", hexDark: "#E2D8AF" });
    expect(tokenOf("action")).toMatchObject({ hexLight: "#0B0D0F", hexDark: "#E2D8AF" });
    expect(tokenOf("background")?.hexDark).toBe("#000000");
  });

  it("defines label-foreground and the four action roles in the palette, never as colour roles", () => {
    for (const name of ["label-foreground", ...ACTION]) {
      expect(STRATA_THEME.palette[name], name).toBeDefined();
      expect(name in STRATA_THEME.colors, name).toBe(false);
    }
    // Ink in light and champagne in dark, with black words in dark (decision 2).
    expect(tokenOf("action")?.light).toBe(STRATA_THEME.colors.foreground.light);
    expect(tokenOf("action")?.dark).toBe(tokenOf("core-strong")?.dark);
    expect(tokenOf("action-foreground")?.dark).toBe("oklch(0 0 0)");
    // All four or none: a theme with some of them is refused, and the stackra theme has none.
    expect(ACTION.some((name) => name in STACKRA_THEME.palette)).toBe(false);
    const partial = Object.fromEntries(
      Object.entries(STRATA_THEME.palette).filter(([name]) => name !== "action"),
    );
    // defineTheme throws InvalidThemeError ("invalid_theme") and lists what is wrong in `problems`.
    let problems: readonly string[] = [];
    try {
      defineTheme({ ...STRATA_THEME, palette: partial });
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidThemeError);
      problems = (error as InvalidThemeError).problems;
    }
    expect(problems.some((problem) => problem.includes("action roles"))).toBe(true);
  });

  it("puts focus on core-strong and keeps the six core roles at ADR 0520's values", () => {
    expect(STRATA_THEME.colors.focus).toEqual(STRATA_THEME.palette["core-strong"]);
    for (const name of CORE)
      expect(STRATA_THEME.palette[name], name).toEqual(STACKRA_THEME.palette[name]);
  });

  it("makes accent-soft and the selection neutral surfaces, and keeps the steel accent", () => {
    // Neutral: oklch chroma below 0.01 and no steel hue 252 (decision 2).
    for (const name of ["accent-soft", "accent-soft-foreground"])
      for (const mode of ["light", "dark"] as const) {
        const [, chroma, hue] =
          tokenOf(name)
            ?.[mode].match(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/)
            ?.slice(1) ?? [];
        expect(Number(chroma), `${name} ${mode}`).toBeLessThan(0.01);
        expect(Number(hue), `${name} ${mode}`).not.toBe(252);
      }
    expect(STRATA_THEME.palette["accent-soft-foreground"]).toEqual(STRATA_THEME.colors.foreground);
    expect(STRATA_THEME.layout.regions["selection"]).toBe("surface-secondary");
    expect(STRATA_THEME.layout.regions["selection-foreground"]).toBe("foreground");
    // The steel accent stays for what reads it today.
    for (const name of ["accent", "accent-foreground"])
      expect(STRATA_THEME.colors[name as "accent"], name).toEqual(
        STACKRA_THEME.colors[name as "accent"],
      );
    for (const name of ["accent-hover", "accent-pressed"])
      expect(STRATA_THEME.palette[name], name).toEqual(STACKRA_THEME.palette[name]);
  });

  it("lays the sidebar on the ground and keeps the other regions", () => {
    const { regions } = STRATA_THEME.layout;
    expect(regions["sidebar"]).toBe("background");
    expect(regions["sidebar-foreground"]).toBe("foreground");
    expect(regions["scrim"]).toBe("backdrop");
    expect(regions["level-0"]).toBe("background");
    expect(regions["level-4"]).toBe("overlay");
    expect(regions["chart-single"]).toBe("accent");
  });

  it("meets every pair of STRATA_CONTRAST_PAIRS in both schemes, as painted", () => {
    expect(checkTheme(STRATA_THEME, STRATA_CONTRAST_PAIRS)).toEqual([]);
  });

  it("meets the default pairs every theme is held to", () => {
    expect(checkTheme(STRATA_THEME)).toEqual([]);
  });

  it("names, for each text and mark the theme draws, the pair over every ground it sits on", () => {
    for (const ground of GROUNDS) {
      for (const fg of ["foreground", "muted", "label-foreground", "link", "danger", "success"])
        expect(has(fg, ground, 4.5), `${fg} on ${ground}`).toBe(true);
      for (const fg of ["field-border", "focus"])
        expect(has(fg, ground, 3), `${fg} on ${ground}`).toBe(true);
      // The dark field is transparent, so its text and edge are measured over the ground it sits on.
      expect(has("field-placeholder", ground, 4.5), `field-placeholder on ${ground}`).toBe(true);
    }
    for (const bg of ["action", "action-hover", "action-pressed"])
      expect(has("action-foreground", bg, 4.5), bg).toBe(true);
    // The pairs are pairs of the theme: every name they use is a role, a palette entry or a derived colour.
    for (const { fg, bg } of STRATA_CONTRAST_PAIRS)
      for (const mode of ["light", "dark"] as const)
        expect(pairRatio(STRATA_THEME, { fg, bg, min: 3 }, mode), `${fg} on ${bg}`).toBeDefined();
  });

  it("draws the ratios ADR 0537 decision 3 records", () => {
    near(range("foreground", "light"), [16.79, 19.47]);
    near(range("foreground", "dark"), [16.69, 18.69]);
    near(range("muted", "light"), [6.1, 7.08]);
    near(range("muted", "dark"), [7.25, 8.12]);
    near(range("label-foreground", "light"), [5.15, 5.98]);
    near(range("label-foreground", "dark"), [4.94, 5.53]);
    near(range("field-border", "light"), [3.38, 3.92]);
    near(range("field-border", "dark"), [3.12, 3.49]);
    near(range("focus", "light"), [7.69, 8.92]);
    near(range("focus", "dark"), [13.11, 14.68]);
    near(range("danger", "light"), [7.03, 8.15]);
    near(range("danger", "dark"), [5.48, 6.13]);
    for (const [light, dark, bg] of [
      [18.64, 14.68, "action"],
      [14.9, 12.5, "action-hover"],
      [11.26, 10.54, "action-pressed"],
    ] as const) {
      expect(ratio("action-foreground", bg, "light")).toBeCloseTo(light, 1);
      expect(ratio("action-foreground", bg, "dark")).toBeCloseTo(dark, 1);
    }
    // The hairline is decorative and held to nothing: 1.31 and 1.21 against the surface.
    expect(ratio("border", "surface", "light")).toBeCloseTo(1.31, 1);
    expect(ratio("border", "surface", "dark")).toBeCloseTo(1.21, 1);
    // The tightest pairs may not go darker (decision 3).
    expect(ratio("label-foreground", "surface-tertiary", "dark")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("field-border", "surface-tertiary", "dark")).toBeGreaterThanOrEqual(3);
  });

  it("draws the status colours as text where they hold 4.5:1 and as marks where they hold 3:1", () => {
    // ADR 0537 decision 3: warning is 4.43:1 on surface-tertiary in light and is never used there as text.
    expect(ratio("warning", "surface-tertiary", "light")).toBeCloseTo(4.43, 1);
    expect(ratio("warning", "surface-tertiary", "light")).toBeGreaterThanOrEqual(3);
    expect(
      STRATA_CONTRAST_PAIRS.some(
        (pair) => pair.fg === "warning" && pair.bg === "surface-tertiary" && pair.min === 4.5,
      ),
    ).toBe(false);
  });

  it("darkens the dark backdrop below a black page", () => {
    expect(STRATA_THEME.colors.backdrop.dark).toBe("oklch(0 0 0 / 0.7)");
    expect(STRATA_THEME.colors.backdrop.light).toBe(STACKRA_THEME.colors.backdrop.light);
  });

  it("sets corners through radius.steps: 4px controls and tags, 8px containers, round avatars", () => {
    expect(STRATA_THEME.radius.base).toBe("0.25rem");
    expect(STRATA_THEME.radius.field).toBe("var(--radius)");
    expect(STRATA_THEME.radius.steps["chip"]).toBe("4px");
    expect(STRATA_THEME.radius.steps["badge"]).toBe("4px");
    // Controls and tooltips follow the field radius (4px) and containers twice it (8px): the renderer's own roles.
    const tokens = nativeTokens(STRATA_THEME).radius;
    expect(tokens["control"]).toBe(4);
    expect(tokens["tooltip"]).toBe(4);
    expect(tokens["container"]).toBe(8);
    expect(tokens["card"]).toBe(8);
    expect(tokens["modal"]).toBe(8);
    expect(tokens["table"]).toBe(8);
    expect(tokens["chip"]).toBe(4);
    expect(tokens["badge"]).toBe(4);
    expect(tokens["avatar"]).toBe(9999);
  });

  it("sets the sizes through the height tokens: 28, 32 and 40px controls, 32px rows, a 48px header", () => {
    const { layout, animation } = STRATA_THEME;
    expect(layout.controlHeight).toEqual({
      sm: "calc(var(--spacing) * 7)",
      md: "calc(var(--spacing) * 8)",
      lg: "calc(var(--spacing) * 10)",
    });
    expect(layout.sizes["table-header"]).toBe("calc(var(--spacing) * 8)");
    expect(layout.sizes["app-header"]).toBe("calc(var(--spacing) * 12)");
    expect(layout.opacity["disabled"]).toBe("0.45");
    expect(animation.pressScale).toBe(1);
    const tokens = nativeTokens(STRATA_THEME);
    expect(tokens.controlHeight).toEqual({ sm: 28, md: 32, lg: 40 });
    expect(tokens.sizes["table-header"]).toBe(32);
    expect(tokens.sizes["app-header"]).toBe(48);
    // The web grid is the stackra theme's 4px unit, and a coarse pointer is held to 44px by the line look (step 3).
    expect(layout.spacing).toBe(STACKRA_THEME.layout.spacing);
  });

  it("sets the type scale: 14/20 reading, 13/20 interface, 12/16 captions, a 24 to 13px heading ladder", () => {
    expect(style("body")).toEqual(["14px", "1.4286", 400, "0em", "sans"]);
    expect(style("small")).toEqual(["13px", "1.5385", 400, "0em", "sans"]);
    expect(style("caption")).toEqual(["12px", "1.3333", 500, "0em", "sans"]);
    expect(style("h1")).toEqual(["24px", "1.3333", 600, "-0.02em", "display"]);
    expect(style("h2")).toEqual(["20px", "1.4", 600, "-0.015em", "display"]);
    expect(style("h3")).toEqual(["16px", "1.5", 600, "-0.01em", "display"]);
    expect(style("h4")).toEqual(["14px", "1.4286", 600, "0em", "display"]);
    expect(style("h5")).toEqual(["13px", "1.5385", 600, "0em", "display"]);
    expect(style("h6")).toEqual(["13px", "1.5385", 600, "0em", "display"]);
    // The mono label is the theme's `label` style, uppercase at 0.04em (the casing is the line look's rule).
    expect(style("label")).toEqual(["11px", "1.4545", 500, "0.04em", "mono"]);
    // The metric figure is 20px at weight 500; the line look sets it in mono.
    expect(STRATA_THEME.typeScale.sizes["metric"]).toEqual({
      size: "1.25rem",
      lineHeight: "1.4",
      weight: 500,
      tracking: "-0.02em",
    });
    // Display, code and the small steps of the scale are the stackra theme's.
    expect(STRATA_THEME.typography["display"]).toEqual(STACKRA_THEME.typography["display"]);
    expect(STRATA_THEME.typography["mono"]).toEqual(STACKRA_THEME.typography["mono"]);
    expect(STRATA_THEME.typeScale.weights).toEqual(STACKRA_THEME.typeScale.weights);
  });

  it("sets the Arabic twins one pixel and 0.2 of line height above the Latin style (ADR 0303 decision 9)", () => {
    for (const name of ["body", "small", "caption", "h1", "h2", "h3", "h4", "h5", "h6"]) {
      const latin = STRATA_THEME.typography[name];
      const arabic = STRATA_THEME.typography[`${name}-ar`];
      expect(latin, name).toBeDefined();
      expect(arabic, `${name}-ar`).toBeDefined();
      expect(Number.parseFloat(arabic?.size ?? ""), `${name}-ar size`).toBe(
        Number.parseFloat(latin?.size ?? "") + 1,
      );
      expect(Number(arabic?.lineHeight), `${name}-ar line height`).toBeCloseTo(
        Number(latin?.lineHeight) + 0.2,
        3,
      );
      expect(arabic?.weight, `${name}-ar weight`).toBe(latin?.weight);
      expect(arabic?.family, `${name}-ar family`).toBe(
        latin?.family === "display" ? "displayArabic" : "arabic",
      );
    }
  });

  it("moves in 120 to 160ms on ease-out, and leaves loops, delays and counts as they are", () => {
    const changed: Record<string, string> = {
      instant: "120ms",
      fast: "140ms",
      moderate: "160ms",
      base: "160ms",
      slow: "160ms",
      indicator: "160ms",
      slower: "160ms",
      reveal: "160ms",
      "overlay-in": "160ms",
      "overlay-out": "120ms",
      "toast-in": "160ms",
      "toast-out": "120ms",
    };
    for (const [name, duration] of Object.entries(changed))
      expect(STRATA_THEME.motion[name], name).toEqual({ duration, easing: "ease-out" });
    // The steps that are not a transition keep the stackra theme's value: a loop, a hold, a delay, a stagger.
    for (const name of Object.keys(STACKRA_THEME.motion))
      if (!(name in changed))
        expect(STRATA_THEME.motion[name], name).toEqual(STACKRA_THEME.motion[name]);
    expect(Object.keys(STRATA_THEME.motion)).toEqual(Object.keys(STACKRA_THEME.motion));
    for (const easing of Object.values(STRATA_THEME.animation.easings))
      expect(easing).toBe("ease-out");
  });

  it("settles every spring in 120 to 170ms without a bounce", () => {
    const names = Object.keys(STRATA_THEME.animation.springs);
    expect(names).toEqual(Object.keys(STACKRA_THEME.animation.springs));
    for (const name of names) {
      const spring = STRATA_THEME.animation.springs[name];
      if (spring === undefined) throw new Error(name);
      // Critically damped: a damping ratio of 1 or more.
      const damping = spring.damping / (2 * Math.sqrt(spring.stiffness * spring.mass));
      expect(damping, name).toBeGreaterThanOrEqual(1);
      const { css, durationMs } = springCurve(spring);
      expect(durationMs, name).toBeGreaterThanOrEqual(120);
      expect(durationMs, name).toBeLessThanOrEqual(170);
      // No sample passes the target.
      const samples = (css.match(/linear\((.*)\)/)?.[1] ?? "").split(",").map(Number);
      expect(Math.max(...samples), name).toBeLessThanOrEqual(1);
    }
  });

  it("draws materials flat: no rim, no specular and no inner depth", () => {
    for (const level of ["ultra-thin", "glass", "glass-clear"] as const) {
      const token = STRATA_THEME.materials.levels[level];
      expect(token.rim, level).toEqual({ light: 0, dark: 0 });
    }
    expect(STRATA_THEME.materials.levels.glass.specular).toBe(0);
    expect(STRATA_THEME.materials.levels["glass-clear"].specular).toBe(0);
    expect(STRATA_THEME.materials.levels.glass.innerDepth?.alpha).toEqual({ light: 0, dark: 0 });
    expect(STRATA_THEME.materials.defaultMode).toBe("solid");
  });

  it("draws surfaces as a ring with no drop shadow, and overlays with one ring and one soft shadow", () => {
    const { shadows } = STRATA_THEME;
    expect(shadows.surface.light).toBe("0px 0px 0px 1px oklch(0.91 0.004 100)");
    expect(shadows.surface.dark).toBe("0px 0px 0px 1px oklch(0.225 0.005 95)");
    for (const name of ["field", "raised", "pressed"] as const)
      expect(shadows[name], name).toEqual({ light: "none", dark: "none" });
    // On true black a shadow does not show: the dark ring is one step brighter than a hairline.
    expect(shadows.overlay.dark).toContain("oklch(0.28 0.005 95)");
    expect(shadows.floating).toEqual(shadows.overlay);
  });

  it("keeps the stackra theme's fonts, spacing and haptics", () => {
    expect(STRATA_THEME.fontFamily).toEqual(STACKRA_THEME.fontFamily);
    expect(STRATA_THEME.spacing).toEqual(STACKRA_THEME.spacing);
    expect(STRATA_THEME.haptics).toEqual(STACKRA_THEME.haptics);
    expect(STRATA_THEME.locale).toEqual(STACKRA_THEME.locale);
  });
});

describe("the package's themes/strata entry points", () => {
  // The package resolves its own name through its `exports` map (`./themes/*`), as an app's import does.
  const require = createRequire(import.meta.url);

  it.each(["web.css", "native.css"])(
    "resolves @stackra/tokens/themes/strata/%s to a committed file",
    (file) => {
      const path = require.resolve(`@stackra/tokens/themes/strata/${file}`);
      expect(path.endsWith(`/assets/public/themes/strata/${file}`)).toBe(true);
      expect(existsSync(path)).toBe(true);
    },
  );
});

describe("themes/strata/web.css", () => {
  it("matches the committed stylesheet byte for byte", async () => {
    await expect(web).toMatchFileSnapshot("../../../../assets/public/themes/strata/web.css");
  });

  it("puts ADR 0537's colours on the light and dark roots", () => {
    const light = blockOf(web, LIGHT);
    const dark = blockOf(web, DARK);
    expect(light).toContain("  --background: oklch(0.985 0.002 100);\n");
    expect(dark).toContain("  --background: oklch(0 0 0);\n");
    expect(light).toContain("  --action: oklch(0.158 0.005 248);\n");
    expect(dark).toContain("  --action: oklch(0.88 0.055 96);\n");
    expect(light).toContain("  --label-foreground: oklch(0.5 0.01 250);\n");
    expect(dark).toContain("  --label-foreground: oklch(0.61 0.006 95);\n");
    expect(light).toContain("  --focus: oklch(0.41 0.08 85);\n");
    expect(dark).toContain("  --focus: oklch(0.88 0.055 96);\n");
    expect(light).toContain("  --selection: var(--surface-secondary);\n");
    expect(dark).toContain("  --selection-foreground: var(--foreground);\n");
  });

  it("puts the shape, size and motion of decisions 4 and 6 on :root", () => {
    const root = blockOf(web, ":root");
    expect(root).toContain("  --control-height-md: calc(var(--spacing) * 8);\n");
    expect(root).toContain("  --radius-chip: 4px;\n");
    expect(root).toContain("  --disabled-opacity: 0.45;\n");
    expect(root).toContain("  --press-scale: 1;\n");
    expect(root).toContain("  --duration-instant: 120ms;\n");
    expect(root).toContain("  --ease-instant: ease-out;\n");
  });
});

describe("STRATA_NATIVE_THEME", () => {
  it("is the strata theme in name and takes its colours, corners and motion", () => {
    expect(STRATA_NATIVE_THEME.name).toBe("strata");
    expect(defineTheme(STRATA_NATIVE_THEME)).toBe(STRATA_NATIVE_THEME);
    expect(STRATA_NATIVE_THEME.colors).toEqual(STRATA_THEME.colors);
    expect(STRATA_NATIVE_THEME.palette).toEqual(STRATA_THEME.palette);
    expect(STRATA_NATIVE_THEME.radius).toEqual(STRATA_THEME.radius);
    expect(STRATA_NATIVE_THEME.shadows).toEqual(STRATA_THEME.shadows);
    expect(STRATA_NATIVE_THEME.motion).toEqual(STRATA_THEME.motion);
    expect(STRATA_NATIVE_THEME.animation).toEqual(STRATA_THEME.animation);
    expect(STRATA_NATIVE_THEME.layout.regions).toEqual(STRATA_THEME.layout.regions);
  });

  it("keeps the stackra theme's native type sizes, control heights and touch target", () => {
    const strata = nativeTokens(STRATA_NATIVE_THEME);
    const stackra = nativeTokens(STACKRA_THEME);
    expect(strata.typeScale).toEqual(stackra.typeScale);
    expect(strata.controlHeight).toEqual(stackra.controlHeight);
    expect(strata.touchTarget).toBe(stackra.touchTarget);
    expect(strata.touchTarget).toBeGreaterThanOrEqual(44);
    expect(strata.sizes).toEqual(stackra.sizes);
    expect(strata.iconSize).toEqual(stackra.iconSize);
    expect(STRATA_NATIVE_THEME.typography).toEqual(STACKRA_THEME.typography);
    expect(STRATA_NATIVE_THEME.typeScale).toEqual(STACKRA_THEME.typeScale);
  });

  it("writes the stackra native stylesheet's type, sizes and spacing, and Strata's colours and corners", () => {
    expect(typeBlocks(native)).toEqual(typeBlocks(stackraNative));
    expect(typeBlocks(native).length).toBeGreaterThan(9);
    for (const prefix of ["--text-", "--spacing", "--field-border-width", "--font-display"])
      expect(lines(native, prefix), prefix).toEqual(lines(stackraNative, prefix));
    // Strata's colours: the roles of the table, the new palette roles and the corner.
    expect(valueIn(variantOf(native, "light"), "background")).toBe("oklch(0.985 0.002 100)");
    expect(valueIn(variantOf(native, "dark"), "background")).toBe("oklch(0 0 0)");
    expect(valueIn(variantOf(native, "dark"), "action")).toBe("oklch(0.88 0.055 96)");
    expect(valueIn(variantOf(native, "light"), "label-foreground")).toBe("oklch(0.5 0.01 250)");
    expect(native).toContain("  --radius-pill: 9999px;");
  });

  it("matches the committed stylesheet byte for byte", async () => {
    await expect(native).toMatchFileSnapshot("../../../../assets/public/themes/strata/native.css");
  });

  it("takes Strata's corners on native: 4px chips and badges, 8px containers", () => {
    const radius = nativeTokens(STRATA_NATIVE_THEME).radius;
    expect(radius["control"]).toBe(4);
    expect(radius["container"]).toBe(8);
    expect(radius["chip"]).toBe(4);
    expect(radius["badge"]).toBe(4);
  });
});
