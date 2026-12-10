/**
 * Stackra file contract:
 * Purpose: proves the web renderer writes every HeroUI v3 colour role, palette colour and shadow for both modes
 *          under the selectors HeroUI's theming docs prescribe, that one `@layer components` block draws HeroUI's
 *          Typography classes in the theme's type scale (with Arabic twins and the weight modifiers) and the glass
 *          material's classes, that the material's levels, modes and fallbacks are written (ADR 0320), and that the committed
 *          assets/public/themes/stackra/web.css equals its output byte for byte. The headings draw the display stacks
 *          (STA-1386). The palette and syntax colours are Tailwind colours, and `.button--core` draws HeroUI's primary
 *          on the champagne core with the accent as its fallback (STA-2015). A theme that defines all four `action` roles
 *          has `.button--core` read them first, each in front of the core and the accent, and a theme with none, or
 *          with only some, keeps the rule as it was. Only a theme with the line look sizes buttons, icon buttons and
 *          fields to 44 px under a coarse pointer, in the components layer and nowhere else; a filled theme writes no
 *          such block. A checked checkbox's fill, and an invalid one's, are written in plain selectors in both themes
 *          (STA-3768). The stackra stylesheet, as rendered and as committed, and the committed stackra native
 *          stylesheet are byte for byte the pinned ones by their SHA-256 once the lines of the surface ladder and the
 *          feedback family are taken out: core `ebc2e42fc`'s (the web one is also 0.33.1's), the web one with the two
 *          checkbox rules of STA-3768 added on purpose, so the Strata opt-in and the ladder change no existing
 *          declaration of any app (STA-3194, STA-3296, STA-3748) and any other change to them is deliberate.
 * Boundary: renders in memory; `vitest run -u` rewrites the committed stylesheet.
 * Runtime: node
 * Governing contract: ADR 0302; ADR 0165 (HeroUI v3 on the web); ADR 0022 (test placement).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { ColorRole } from "#contracts/enums/color-role.enum";
import { MaterialLevel } from "#contracts/enums/material-level.enum";
import { MaterialMode } from "#contracts/enums/material-mode.enum";
import { SyntaxRole } from "#contracts/enums/syntax-role.enum";
import type { Theme } from "#contracts/types/theme.type";
import { MATERIAL_MODES } from "#core/constants/material-modes.constant";
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { STRATA_THEME } from "#core/constants/strata-theme.constant";
import { SURFACE_VARIABLE_NAMES } from "#core/constants/surface-variable-names.constant";
import { motionDurationNames } from "#core/functions/motion-duration-names.function";
import { renderWebCss } from "#core/functions/render-web-css.function";

const css = renderWebCss(STACKRA_THEME);
const blockOf = (selector: string) => css.split(`${selector} {\n`)[1]?.split("\n}")[0] ?? "";

const layer = css.split("@layer components {\n")[1]?.split("\n}\n")[0] ?? "";

/** The champagne core of ADR 0520 (brand rules §39), which only the stackra theme defines. */
const CORE = ["core", "core-strong", "core-hover", "core-pressed", "core-soft", "core-foreground"];

// @covers sta-350:FR-003 sta-350:FR-020
describe("renderWebCss", () => {
  it("matches the committed stylesheet byte for byte", async () => {
    await expect(css).toMatchFileSnapshot("../../../../assets/public/themes/stackra/web.css");
  });

  it("puts light colours on :root and [data-theme=light], dark on .dark and [data-theme=dark]", () => {
    for (const [selector, mode] of [
      [':root,\n[data-theme="light"]', "light"],
      ['.dark,\n[data-theme="dark"]', "dark"],
    ] as const) {
      const block = blockOf(selector);
      for (const role of ColorRole)
        expect(block, role).toContain(`  --${role}: ${STACKRA_THEME.colors[role][mode]};\n`);
      for (const [name, token] of Object.entries(STACKRA_THEME.palette))
        expect(block, name).toContain(`  --${name}: ${token[mode]};\n`);
      for (const shadow of ["surface", "overlay", "field"] as const)
        expect(block).toContain(`  --${shadow}-shadow: ${STACKRA_THEME.shadows[shadow][mode]};`);
    }
  });

  it("puts fonts, type, spacing, radius and motion on :root once", () => {
    const root = blockOf(":root");
    expect(root).toContain('  --font-sans: "Geist", ui-sans-serif, system-ui, sans-serif;');
    expect(root).toContain('  --font-display: "Geist", ui-sans-serif, system-ui, sans-serif;');
    expect(root).toContain("  --h1: 600 40px/1.1 var(--font-display);");
    expect(root).toContain("  --h1-ar: 600 38px/1.35 var(--font-display-arabic);");
    expect(root).toContain("  --body-ar: 400 17px/1.8 var(--font-arabic);");
    expect(root).toContain("  --label-letter-spacing: 0.06em;");
    expect(root).toContain("  --space-4: 16px;");
    expect(root).toContain("  --radius: 0.25rem;\n  --field-radius: var(--radius);");
    expect(root).toContain("  --radius-app-tile: 21.875%;");
    expect(root).toContain("  --duration-fast: 150ms;\n  --ease-fast: ease-out;");
    expect(root).not.toContain("--background");
  });

  it("stops motion under prefers-reduced-motion and sets the Arabic stack for lang(ar)", () => {
    const zeroed = motionDurationNames(STACKRA_THEME)
      .map((name) => `    ${name}: 0ms;\n`)
      .join("");
    expect(css).toContain(
      `@media (prefers-reduced-motion: reduce) {\n  :root {\n${zeroed}    --press-scale: 1;\n    --enter-distance: 0px;\n  }\n`,
    );
    expect(css).toContain(":root:lang(ar) {\n  font-family: var(--font-arabic);\n}");
  });

  it("sweeps a skeleton from the inline-start side and stops every skeleton animation under reduced motion", () => {
    // @covers sta-350:FR-045
    const shimmer = '.skeleton--shimmer:is(:dir(rtl), [dir="rtl"], [dir="rtl"] *)';
    const rtl = css.split(`${shimmer}::after,\n${shimmer}::before {\n`)[1];
    expect(rtl?.startsWith("  animation-direction: reverse;\n}")).toBe(true);
    // Unlayered: the rule sits before the `components` layer, so it beats HeroUI's animation.
    expect(css.indexOf(shimmer)).toBeLessThan(css.indexOf("@layer components"));
    expect(css.match(/@media \(prefers-reduced-motion/g)).toHaveLength(1);
    const motion =
      css.split("@media (prefers-reduced-motion: reduce) {")[1]?.split("\n}\n")[0] ?? "";
    expect(motion).toContain("--duration-fast: 0ms;");
    expect(motion).toContain(
      "  .skeleton--shimmer::after,\n  .skeleton--shimmer::before,\n  .skeleton--pulse {\n    animation: none;\n  }",
    );
  });

  it("ends every transition and animation at once under data-motion none", () => {
    const zeroed = motionDurationNames(STACKRA_THEME)
      .map((name) => `  ${name}: 0ms;\n`)
      .join("");
    expect(css).toContain(`html[data-motion="none"] {\n${zeroed}  scroll-behavior: auto;\n}`);
    const all = css.split('html[data-motion="none"] *::after {\n')[1]?.split("\n}")[0] ?? "";
    expect(all).toContain("animation-duration: 0s !important;");
    expect(all).toContain("transition-duration: 0s !important;");
    // Unlayered and outside the components layer, so it beats every component's own timing.
    expect(css.indexOf('html[data-motion="none"] *')).toBeLessThan(
      css.indexOf("@layer components"),
    );
  });

  it("draws HeroUI's Typography classes in the theme's scale inside the one components layer", () => {
    expect(css.match(/@layer components \{/g)).toHaveLength(1);
    expect(layer).toContain(
      "  .typography--h1 {\n    font: var(--h1);\n    letter-spacing: var(--h1-letter-spacing);\n  }",
    );
    expect(layer).toContain(
      "  .typography--h1:where(:lang(ar)) {\n    font: var(--h1-ar);\n    letter-spacing: var(--h1-ar-letter-spacing);\n  }",
    );
    // `small` and `caption` are the theme's names for HeroUI's body-sm and body-xs.
    expect(layer).toContain("  .typography--body-sm {\n    font: var(--small);");
    expect(layer).toContain("  .typography--body-xs {\n    font: var(--caption);");
    expect(layer).toContain("  .typography--h6:where(:lang(ar)) {\n    font: var(--h6-ar);");
  });

  it("states HeroUI's weight modifiers after the last type rule", () => {
    const lastType = layer.lastIndexOf(".typography--body-xs:where(:lang(ar))");
    for (const [name, weight] of [
      ["normal", 400],
      ["medium", 500],
      ["semibold", 600],
      ["bold", 700],
    ] as const) {
      const at = layer.indexOf(`.typography--weight-${name} {\n    font-weight: ${weight};`);
      expect(at, name).toBeGreaterThan(lastType);
    }
  });

  it("writes no rule for a type the theme does not define, nor an Arabic twin it lacks", () => {
    const { h4, "h4-ar": _arabic, ...typography } = STACKRA_THEME.typography;
    const withoutH4 = renderWebCss({ ...STACKRA_THEME, typography } as Theme);
    expect(h4).toBeDefined();
    expect(withoutH4).not.toContain(".typography--h4");
    expect(withoutH4).toContain(".typography--h5 {");
    const { "h5-ar": _twin, ...noTwin } = STACKRA_THEME.typography;
    expect(renderWebCss({ ...STACKRA_THEME, typography: noTwin } as Theme)).not.toContain(
      ".typography--h5:where(:lang(ar))",
    );
  });

  it("writes each material level's share, fill and filter in both colour blocks, and its blur and saturation once", () => {
    const light = blockOf(':root,\n[data-theme="light"]');
    const dark = blockOf('.dark,\n[data-theme="dark"]');
    // The untinted standard levels; glass (tinted) and glass-clear (a dim) have their own test.
    for (const level of MaterialLevel.filter(
      (name) =>
        !STACKRA_THEME.materials.levels[name].tint &&
        STACKRA_THEME.materials.levels[name].tintSource !== "none",
    )) {
      const token = STACKRA_THEME.materials.levels[level];
      expect(light).toContain(`  --material-${level}-share: ${token.fill.light};`);
      expect(dark).toContain(`  --material-${level}-share: ${token.fill.dark};`);
      for (const block of [light, dark]) {
        // The thick level, which muted text sits on, also takes the mode's thick floor (solid in liquid).
        const floor =
          level === "thick"
            ? "max(var(--material-fill-floor), var(--material-thick-floor))"
            : "var(--material-fill-floor)";
        expect(block).toContain(
          `  --material-${level}-fill: color-mix(in oklch, var(--surface) calc(clamp(${floor}, var(--material-${level}-share) * var(--material-fill-scale), 1) * 100%), transparent);`,
        );
        expect(block).toContain(
          `  --material-${level}-filter: blur(calc(var(--material-${level}-blur)`,
        );
      }
      expect(blockOf(":root")).toContain(`  --material-${level}-blur: ${token.blur};`);
    }
    expect(dark).toContain(
      `  --material-highlight-share: ${STACKRA_THEME.materials.highlight.dark};`,
    );
    // The sheen is the rim light spread down, so it takes the scheme's rim-light share: faint on a dark scheme.
    for (const block of [light, dark])
      expect(block).toContain(
        "  --material-sheen-color: color-mix(in oklch, oklch(1 0 0) calc(var(--material-sheen) * var(--material-highlight-share) * 100%), transparent);",
      );
  });

  it("writes every mode's factors on [data-material], the theme's default mode also on :root", () => {
    for (const mode of MaterialMode) {
      const factors = MATERIAL_MODES[mode];
      const block = blockOf(`[data-material="${mode}"]`);
      expect(block, mode).toContain(`  --material-fill-floor: ${factors.fillFloor};`);
      expect(block, mode).toContain(`  --material-thick-floor: ${factors.thickFloor};`);
      expect(block, mode).toContain(`  --material-sheen: ${factors.sheen};`);
    }
    // The stackra theme is product UI: solid unless a page asks for glass (ADR 0320 as amended 2026-10-31).
    expect(STACKRA_THEME.materials.defaultMode).toBe("solid");
    expect(blockOf(":root")).toContain("  --material-fill-floor: 1;");
    expect(blockOf(":root")).toContain("  --material-thick-floor: 1;");
    // A theme with no default mode is drawn as written, glass.
    const { defaultMode: _, ...asWritten } = STACKRA_THEME.materials;
    expect(renderWebCss({ ...STACKRA_THEME, materials: asWritten })).toContain(
      "  --material-fill-floor: 0;",
    );
    expect(MATERIAL_MODES.solid).toMatchObject({ fillFloor: 1, thickFloor: 1, blurScale: 0 });
  });

  it("draws the material classes in the components layer, the regular level as .material", () => {
    expect(layer).toContain(
      "  .material,\n  .material-regular {\n    background-color: var(--material-regular-fill);",
    );
    expect(layer).toContain("  .material-thin {\n    background-color: var(--material-thin-fill);");
    expect(layer).toContain("    backdrop-filter: var(--material-thick-filter);");
    expect(layer).toContain("    border: 1px solid var(--material-edge);");
  });

  it("draws the bar material as the theme's background glass with foreground text, solid without color-mix", () => {
    expect(layer).toContain(
      "  .material-bar {\n    background-color: var(--background);\n    color: var(--foreground);\n  }",
    );
    // The mode's floor lifts the share: the solid mode (and so reduced transparency and more contrast) is opaque.
    expect(layer).toContain(
      "      background-color: color-mix(in oklch, var(--background) calc(max(var(--material-fill-floor), 0.88) * 100%), transparent);",
    );
  });

  it("turns the material solid under reduced transparency, more contrast and no backdrop filter", () => {
    expect(css).toContain(
      "@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {\n  :root,\n  [data-material] {\n    --material-fill-scale: 1;\n    --material-fill-floor: 1;\n    --material-thick-floor: 1;\n    --material-blur-scale: 0;",
    );
    expect(css).toContain(
      "@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {\n  :root,\n  [data-material] {\n    --material-fill-scale: 1;\n    --material-fill-floor: 1;",
    );
    expect(css).toContain("@media (forced-colors: active) {");
    // The fallbacks come after the mode blocks, so they win at equal specificity.
    expect(css.indexOf("prefers-reduced-transparency")).toBeGreaterThan(
      css.indexOf('[data-material="liquid"]'),
    );
  });

  it("gives a browser without color-mix a static, opaque material after the colour blocks", () => {
    const query =
      "@supports not (color: color-mix(in oklch, white, black)) {\n  :root,\n  .dark,\n  [data-theme] {\n";
    const fallback = css.split(query)[1]?.split("\n  }\n}")[0] ?? "";
    for (const level of MaterialLevel) {
      expect(fallback).toContain(`    --material-${level}-fill: var(--surface);`);
      expect(fallback).toContain(`    --material-${level}-filter: none;`);
    }
    expect(fallback).toContain("    --material-edge: var(--border);");
    expect(fallback).toContain("    --material-sheen-color: transparent;");
    // Equal specificity to the colour blocks (one class or attribute), so coming later is what makes it win.
    expect(css.indexOf(query)).toBeGreaterThan(css.indexOf('.dark,\n[data-theme="dark"] {'));
  });

  // @covers sta-425:FR-002 sta-425:P-002
  it("puts the secondary button and the close button on the control fill with no backdrop filter (ADR 0319), and keeps tertiary and outline distinct", () => {
    expect(layer).toContain(
      "  .button--secondary {\n    --button-bg: var(--material-control-fill);",
    );
    // ADR 0501: tertiary is the neutral `default` fill, outline a transparent button inside the border role.
    expect(layer).toContain("  .button--tertiary {\n    --button-bg: var(--default);");
    expect(layer).toContain(
      "  .button--outline {\n    --button-bg: transparent;\n    --button-bg-hover: color-mix(in oklch, transparent, var(--foreground) calc(var(--state-hover) * 100%));",
    );
    expect(layer).toContain('  .button--ghost:hover,\n  .button--ghost[data-hovered="true"],');
    expect(layer).toContain(
      "  .close-button--default {\n    background-color: var(--material-control-fill);",
    );
    expect(layer).not.toContain(".button--primary");
    // One box for every variant: the solid ones keep a transparent border the width of the outlined ones' edge.
    expect(layer).toContain("  .button {\n    border: 1px solid transparent;\n  }");
    const buttons = layer.slice(
      layer.indexOf(".button--secondary"),
      layer.indexOf("  .radio .radio__control"),
    );
    // Decision 2: a control carries the fill and a hairline edge, never a backdrop filter.
    expect(buttons).not.toContain("backdrop-filter");
    // HeroUI's focus ring is a box-shadow: the glass buttons must not set one.
    expect(buttons).not.toContain("box-shadow");
    expect(css).toContain(
      "  .button--outline,\n  .close-button--default {\n    border-color: CanvasText;",
    );
  });

  it("draws the radio and the switch round, an off switch edged with a muted thumb, a selected toggle button solid accent, fields with a 1px edge and help text in its own direction", () => {
    expect(layer).toContain(
      "  .radio .radio__control,\n  .radio .radio__indicator,\n  .radio .radio__indicator::before,\n  .switch .switch__control,\n  .switch .switch__thumb {\n    border-radius: var(--radius-full);\n  }",
    );
    expect(layer).toContain(
      '  .switch:not([data-selected="true"], [aria-checked="true"]) .switch__control {\n    outline: var(--field-border-width) solid var(--field-border);\n    outline-offset: calc(-1 * var(--field-border-width));\n  }',
    );
    expect(layer).toContain(
      '  .switch:not([data-selected="true"], [aria-checked="true"]):not([data-disabled="true"]) .switch__thumb {\n    background-color: var(--muted);\n  }',
    );
    expect(layer).not.toContain("--switch-control-bg");
    expect(layer).toContain(
      "  .toggle-button {\n    --toggle-button-bg-selected: var(--accent);\n    --toggle-button-bg-selected-hover: var(--accent-hover);\n    --toggle-button-bg-selected-pressed: var(--accent-hover);\n    --toggle-button-fg-selected: var(--accent-foreground);\n  }",
    );
    expect(blockOf(":root")).toContain("  --field-border-width: 1px;");
    expect(layer).toContain(
      '  [data-slot="description"],\n  [data-slot="field-error"] {\n    unicode-bidi: plaintext;\n  }',
    );
  });

  // STA-3768: HeroUI turns a checked checkbox's fill on with one compiled `:is(A, B):before` rule, and a stylesheet
  // step that dropped it drew checked boxes empty while mixed ones were filled. The theme writes the fill again plainly.
  it("writes a checked checkbox's fill, and an invalid one's danger fill after it, in plain selectors", () => {
    const checked =
      '  .checkbox[data-selected="true"] .checkbox__control::before,\n  .checkbox[aria-checked="true"] .checkbox__control::before {\n    scale: 1;\n    opacity: 1;\n  }';
    const invalid =
      '  .checkbox[data-invalid="true"][data-selected="true"] .checkbox__control::before,\n  .checkbox[data-invalid="true"][aria-checked="true"] .checkbox__control::before,\n  .checkbox[aria-invalid="true"][data-selected="true"] .checkbox__control::before,\n  .checkbox[aria-invalid="true"][aria-checked="true"] .checkbox__control::before {\n    background-color: var(--danger);\n  }';
    for (const sheet of [layer, renderWebCss(STRATA_THEME)]) {
      expect(sheet).toContain(checked);
      expect(sheet).toContain(invalid);
      // Heavier and later, so an invalid checked box stays danger, never the accent.
      expect(sheet.indexOf(invalid)).toBeGreaterThan(sheet.indexOf(checked));
    }
  });

  it("derives the control fill from the thick level, floored at the frosted mode's floor, and makes it static without color-mix", () => {
    for (const block of [
      blockOf(':root,\n[data-theme="light"]'),
      blockOf('.dark,\n[data-theme="dark"]'),
    ])
      expect(block).toContain(
        `  --material-control-fill: color-mix(in oklch, var(--surface) calc(clamp(max(var(--material-fill-floor), ${MATERIAL_MODES.frosted.fillFloor}), var(--material-thick-share) * var(--material-fill-scale), 1) * 100%), transparent);`,
      );
    expect(css).toContain("    --material-control-fill: var(--surface);");
  });

  // ADR 0501: HeroUI's derived radii reach no component unmapped, a field matches a button, and a section can wear
  // another theme.
  it("maps every HeroUI radius consumer to a role and sizes controls from the control heights", () => {
    for (const rule of [
      "  .alert,\n  .accordion--surface,\n  .toolbar--attached {\n    border-radius: var(--radius-container);",
      "  .table-root {\n    border-radius: var(--radius-table);",
      "  .toast {\n    border-radius: var(--radius-toast);",
      "  .button {\n    height: var(--control-height-md);",
      "    padding-block: calc(var(--spacing) * 2 - var(--field-border-width));",
      "  .table__column {\n    height: var(--size-table-header);",
      "  .tray__body {\n    background-color: var(--tray-body);",
    ])
      expect(layer).toContain(rule);
    expect(css).toContain(
      "--radius-control-inner: max(2px, calc(var(--radius-control) - 0.25rem));",
    );
    // The roles come before the steps, so a theme's `radius.steps.control` wins.
    expect(css.indexOf("--radius-control: var(--field-radius);")).toBeLessThan(
      css.indexOf("--radius-sm: 2px;"),
    );
  });

  it("writes only the variable blocks under a scope for a nested theme", () => {
    const scoped = renderWebCss(STACKRA_THEME, { scope: '[data-preset="x"]' });
    expect(scoped).toContain('[data-preset="x"] {\n  --radius: 0.25rem;');
    expect(scoped).toContain('.dark [data-preset="x"],');
    expect(scoped).not.toContain("@layer components");
    expect(scoped).not.toContain(":root");
  });

  it("writes the vibrant soft foregrounds and stills every animation when the theme turns them on and off", () => {
    const flipped = renderWebCss({
      ...STACKRA_THEME,
      layout: { ...STACKRA_THEME.layout, vibrant: true, animations: false },
    });
    expect(flipped).toContain(
      "  --accent-soft-foreground: color-mix(in oklch, var(--accent) 88%, var(--foreground));",
    );
    expect(flipped).toContain(
      ":root *,\n:root *::before,\n:root *::after {\n  animation-duration: 0s !important;",
    );
    expect(css).not.toContain("--accent-soft-foreground: color-mix(");
  });

  it("never places the switch thumb with a physical side, so right to left mirrors it (ADR 0060)", () => {
    // HeroUI moves the thumb with logical properties; a theme rule with left, right or translateX would pin it to one
    // side and draw an Arabic switch backwards.
    const rules = [...css.matchAll(/[^{}]*\.switch[^{}]*\{[^}]*\}/g)].map(([rule]) => rule);
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules)
      expect(rule).not.toMatch(
        /(?:^|[\s;{])(?:left|right|margin-left|margin-right|translate|transform)\s*:/,
      );
  });

  // @covers sta-2015:FR-002
  it("registers the palette and the syntax colours as Tailwind colours, so text-core and bg-core-strong resolve", () => {
    const registered = css.split("@theme inline {\n")[1]?.split("\n}")[0] ?? "";
    for (const name of CORE)
      expect(registered, name).toContain(`  --color-${name}: var(--${name});`);
    expect(registered.split("\n")).toHaveLength(
      Object.keys(STACKRA_THEME.palette).length + SyntaxRole.length + SURFACE_VARIABLE_NAMES.length,
    );
    expect(css.indexOf("@theme inline {")).toBeLessThan(css.indexOf(":root {"));
    // A scoped stylesheet only repaints a section, so it registers no utilities.
    expect(renderWebCss(STACKRA_THEME, { scope: '[data-preset="x"]' })).not.toContain("@theme");
  });

  // @covers sta-2015:FR-003
  it("draws the core button as HeroUI's primary on the champagne core, and as the primary where a theme has none", () => {
    const rule =
      "  .button--core {\n    --button-bg: var(--core-strong, var(--accent));\n    --button-bg-hover: var(--core-hover, var(--accent-hover));\n    --button-bg-pressed: var(--core-pressed, var(--accent-hover));\n    --button-fg: var(--core-foreground, var(--accent-foreground));\n  }";
    expect(layer).toContain(rule);
    for (const name of CORE) {
      expect(blockOf(':root,\n[data-theme="light"]')).toContain(`  --${name}: `);
      expect(blockOf('.dark,\n[data-theme="dark"]')).toContain(`  --${name}: `);
    }
    const palette = Object.fromEntries(
      Object.entries(STACKRA_THEME.palette).filter(([name]) => !CORE.includes(name)),
    );
    const plain = renderWebCss({ ...STACKRA_THEME, palette });
    expect(plain).toContain(rule);
    expect(plain).not.toMatch(/--core[\w-]*:/);
  });
});

/** The four roles of the main action (ADR 0537 decision 3), here with any colour that passes the schema. */
const ACTION = ["action", "action-hover", "action-pressed", "action-foreground"] as const;
const withAction = (names: readonly string[]): Theme => ({
  ...STACKRA_THEME,
  palette: {
    ...STACKRA_THEME.palette,
    ...Object.fromEntries(names.map((name) => [name, STACKRA_THEME.colors.accent])),
  },
});
const layerOf = (theme: Theme) =>
  renderWebCss(theme).split("@layer components {\n")[1]?.split("\n}\n")[0] ?? "";
const coreRuleOf = (theme: Theme) =>
  layerOf(theme).split("  .button--core {\n")[1]?.split("\n  }\n")[0] ?? "";

// Traces to STA-3194 (ADR 0537, the look switch).
describe("renderWebCss, the action roles of the core button", () => {
  it("reads each action role first, then the core, then the accent, for a theme that defines all four", () => {
    expect(coreRuleOf(withAction(ACTION))).toBe(
      [
        "    --button-bg: var(--action, var(--core-strong, var(--accent)));",
        "    --button-bg-hover: var(--action-hover, var(--core-hover, var(--accent-hover)));",
        "    --button-bg-pressed: var(--action-pressed, var(--core-pressed, var(--accent-hover)));",
        "    --button-fg: var(--action-foreground, var(--core-foreground, var(--accent-foreground)));",
      ].join("\n"),
    );
  });

  it("writes the rule as on 0.33.1 when a palette holds only some of the four, so a label never meets another pair's fill", () => {
    // defineTheme refuses such a theme; the renderer, given one directly, still never mixes the pairs.
    for (const roles of [["action"], ["action", "action-foreground"], ACTION.slice(1)])
      expect(coreRuleOf(withAction(roles)), roles.join()).toBe(coreRuleOf(STACKRA_THEME));
  });

  it("writes the rule as on 0.33.1 for a theme with no action role, with or without a core", () => {
    const old = [
      "    --button-bg: var(--core-strong, var(--accent));",
      "    --button-bg-hover: var(--core-hover, var(--accent-hover));",
      "    --button-bg-pressed: var(--core-pressed, var(--accent-hover));",
      "    --button-fg: var(--core-foreground, var(--accent-foreground));",
    ].join("\n");
    expect(coreRuleOf(STACKRA_THEME)).toBe(old);
    const palette = Object.fromEntries(
      Object.entries(STACKRA_THEME.palette).filter(([name]) => !CORE.includes(name)),
    );
    expect(coreRuleOf({ ...STACKRA_THEME, palette })).toBe(old);
    expect(css).not.toMatch(/var\(--action/);
  });
});

/** The coarse-pointer block of the components layer: its selectors and declarations, rule by rule. */
const coarseBlockOf = (theme: Theme) =>
  layerOf(theme).split("  @media (pointer: coarse) {\n")[1]?.split("\n  }")[0] ?? "";

const FIELDS = [
  ".input",
  ".input-group",
  ".select__trigger",
  ".date-input-group",
  ".number-field__group",
  ".search-field__group",
  ".combo-box__input-group",
];

describe("renderWebCss, the coarse pointer", () => {
  const line = { ...STACKRA_THEME.layout, look: "line" as const };
  const lineShort = {
    ...line,
    touchTarget: "16px",
    controlHeight: { sm: "20px", md: "24px", lg: "28px" },
  };
  const short = {
    ...STACKRA_THEME.layout,
    touchTarget: "16px",
    controlHeight: { sm: "20px", md: "24px", lg: "28px" },
  };
  const lineThemes: readonly (readonly [string, Theme])[] = [
    ["a line theme", { ...STACKRA_THEME, layout: line }],
    ["a line theme with a short touch target", { ...STACKRA_THEME, layout: lineShort }],
  ];
  // The coarse block belongs to the line look alone (ADR 0537 decision 4 as amended): a filled theme, the stackra
  // theme included, keeps the stylesheet it had, so the Strata opt-in changes no existing app.
  const filledThemes: readonly (readonly [string, Theme])[] = [
    ["the stackra theme", STACKRA_THEME],
    [
      "a theme that says filled",
      { ...STACKRA_THEME, layout: { ...STACKRA_THEME.layout, look: "filled" } },
    ],
    ["a filled theme with a short touch target", { ...STACKRA_THEME, layout: short }],
  ];

  it.each(lineThemes)("sizes buttons, icon buttons and fields to 44 px for %s", (_name, theme) => {
    expect(coarseBlockOf(theme)).toBe(
      [
        `    ${[".button", ...FIELDS].join(",\n    ")} {`,
        "      min-height: 44px;",
        "    }",
        "    .button--icon-only {",
        "      min-width: 44px;",
        "    }",
      ].join("\n"),
    );
  });

  it.each(filledThemes)("writes no coarse-pointer block for %s", (_name, theme) => {
    expect(renderWebCss(theme)).not.toContain("pointer: coarse");
  });

  it("writes one coarse-pointer block for a line theme, inside the components layer", () => {
    const theme = { ...STACKRA_THEME, layout: line };
    expect(renderWebCss(theme).split("@media (pointer: coarse)")).toHaveLength(2);
    expect(layerOf(theme)).toContain("@media (pointer: coarse)");
  });

  it("keeps the nested input of a group at no minimum height, which wins by weight", () => {
    expect(layerOf(STACKRA_THEME)).toContain(
      "  .input-group .input,\n  .number-field__group .input,\n  .search-field__group .input {\n    min-height: 0;\n  }",
    );
  });
});

/**
 * The SHA-256 of the stackra theme's committed stylesheets at core `ebc2e42fc`, the base of release 0.34.0, from
 * `git show ebc2e42fc:packages/design-system/tokens/assets/public/themes/stackra/<file>`. The native one stayed
 * that commit's until STA-3880. The web one was also the `@stackra/tokens@0.33.1` release's (`84d53fc1…`, tag
 * `@stackra/tokens@0.33.1`, commit 79f0ba8e6) until STA-3768 added, on purpose, the two rules that write a checked
 * checkbox's fill in plain selectors. Both were re-pinned at core `50caeb101e` (STA-3880), which renamed, on purpose,
 * the old product-named AI tokens to `assistant-*` (`mark-eyes` became `mark-glyph`) and gave them the neutral
 * colours on the accent's hue; nothing else in either file changed (STA-4029).
 */
const STACKRA_SHA256 = {
  "web.css": "8af785d12bd24538c388b3996e1fcfd647b9eb4f87a3f718635ac59e91e647db",
  "native.css": "747e36fb3d7308542cb637068356a2091a305733af33b8778c6e4be6a57a70f9",
} as const;

/** The SHA-256 of `text`, as hex. */
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** A line that declares or registers a surface-ladder or feedback-family property (STA-3748). */
const LADDER_LINE = new RegExp(`^\\s*--(?:color-)?(?:${SURFACE_VARIABLE_NAMES.join("|")}): `);

/** `text` without the ladder's and the family's lines: what every app drew before STA-3748. */
const withoutLadder = (text: string) =>
  text
    .split("\n")
    .filter((line) => !LADDER_LINE.test(line))
    .join("\n");

describe("renderWebCss, the stackra stylesheets against their pinned hashes", () => {
  it("renders the stackra web stylesheet byte for byte as pinned, and only adds the ladder and the family", () => {
    expect(sha256(withoutLadder(css))).toBe(STACKRA_SHA256["web.css"]);
    expect(css.length).toBeGreaterThan(withoutLadder(css).length);
  });

  it.each(Object.entries(STACKRA_SHA256))(
    "keeps every line of the committed themes/stackra/%s, adding only the ladder's and the family's",
    (file, hash) => {
      const committed = readFileSync(
        new URL(`../../../../assets/public/themes/stackra/${file}`, import.meta.url),
        "utf8",
      );
      expect(sha256(withoutLadder(committed))).toBe(hash);
    },
  );
});
