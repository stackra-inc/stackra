/**
 * Stackra file contract:
 * Purpose: renders a theme to the Uniwind theme HeroUI Native reads: the radii (with the web's `--radius-pill`) and the field edge in `@theme`, and the colour roles,
 *          shadows and palette in `@layer theme { :root { @variant light { … } @variant dark { … } } }`, the shape
 *          HeroUI Native's theming docs and Uniwind's custom-theme docs prescribe. Both variants define the same
 *          variables. The palette (ADR 0340 decision 7) and the syntax colours (`--syntax-<role>`) are written as `--<name>` in both variants, as on the web, and
 *          registered as a Uniwind colour, `--color-<name>: var(--<name>)`, in `@theme inline static`, the way HeroUI
 *          Native registers its roles: its own `color-mix` steps of the same name (`accent-soft`,
 *          `accent-soft-foreground`, `accent-hover`) take the theme's value, the rest become classes such as
 *          `bg-accent-pressed` or `bg-chart-1`, and a runtime update of `--<name>` (the mobile theme store sends the
 *          palette from `themeVariables().stackra`) repaints them. It also restyles HeroUI Native's text classes
 *          (`.text__root--type-*`) in the theme's type scale, in px, and writes the Arabic twins as `.type-<token>-ar`
 *          classes for the native Text to add.
 *          The display faces are registered in `@theme` as `--font-display` and `--font-display-arabic` (Uniwind's
 *          `font-display` and `font-display-arabic` classes), each the first family of its stack, since React Native
 *          takes one family name; the native Text adds them to headings (STA-1386).
 *          Each variant ends with the surface ladder and the feedback family (`surfaceVariables(theme, mode, "native")`,
 *          STA-3748), registered as Uniwind colours as the palette is (`bg-ground`, `border-surface-edge`); a region
 *          is written as its role and a HeroUI derivation as its `color-mix`, so the native value is the web's.
 * Boundary: a pure function from a Theme to a string; it validates nothing (`defineTheme` does) and writes no file.
 *          The spacing unit (`--spacing`) and the raised and pressed shadows are written as on the web; the numeric
 *          sizes, radii and type steps reach native components through `nativeTokens(theme)` (ADR 0501). The other
 *          fonts, the legacy spacing steps, motion and material are web-only, bar the material highlight share
 *          (`--material-highlight-share`, per variant), which the native charts read to light their marks. Font weight is left to HeroUI Native's `font-*`
 *          classes, because with custom fonts a weight selects a family there.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0165 (HeroUI Native and Uniwind on native); ADR 0340
 *          (decision 7).
 */
import { ColorRole } from "#contracts/enums/color-role.enum";
import { SyntaxRole } from "#contracts/enums/syntax-role.enum";
import type { Theme } from "#contracts/types/theme.type";
import type { TypographyToken } from "#contracts/types/typography-token.type";
import { HEROUI_TYPOGRAPHY_TOKENS } from "#core/constants/heroui-typography-tokens.constant";
import { SURFACE_VARIABLE_NAMES } from "#core/constants/surface-variable-names.constant";
import { fontStackOf } from "#core/functions/font-stack-of.function";
import { nativeTokens } from "#core/functions/native-tokens.function";
import { surfaceVariables } from "#core/functions/surface-variables.function";
import { syntaxColours } from "#core/functions/syntax-colours.function";

const SHADOWS = ["surface", "overlay", "field", "raised", "pressed"] as const;

/** A number as CSS prints it: two decimals at most (so 40 * 1.1 is 44, not 44.00000000000001), and no `-0`. */
const px = (value: number) => `${Math.round(value * 100) / 100 || 0}px`;

/**
 * The size, line height and letter spacing of a type token in absolute px, which is all React Native takes (no `font`
 * shorthand, no unitless line height, no `em`). `defineTheme` guarantees a px size, a unitless or px line height and
 * a zero, `em` or px letter spacing.
 */
function absoluteStyle({ size, lineHeight, letterSpacing }: TypographyToken): string[] {
  const fontSize = Number.parseFloat(size);
  const lineHeightPx = lineHeight.endsWith("px")
    ? Number.parseFloat(lineHeight)
    : fontSize * Number.parseFloat(lineHeight);
  const letterSpacingPx = letterSpacing.endsWith("em")
    ? fontSize * Number.parseFloat(letterSpacing)
    : Number.parseFloat(letterSpacing);
  return [
    `  font-size: ${px(fontSize)};`,
    `  line-height: ${px(lineHeightPx)};`,
    `  letter-spacing: ${px(letterSpacingPx)};`,
  ];
}

/** The first family of a stack, as written (`"Geist"`): React Native sets one family, not a fallback list. */
const firstFamily = (stack: string) => stack.split(",")[0]?.trim() ?? stack;

/** The native stylesheet of `theme`, to load after `@import "heroui-native/styles"` in the Uniwind entry CSS. */
export function renderNativeCss(theme: Theme): string {
  const native = nativeTokens(theme);
  const palette = [
    ...Object.keys(theme.palette),
    ...SyntaxRole.map((role) => `syntax-${role}`),
    ...SURFACE_VARIABLE_NAMES,
  ];
  const variant = (mode: "light" | "dark") =>
    [
      `    @variant ${mode} {`,
      ...ColorRole.map((role) => `      --${role}: ${theme.colors[role][mode]};`),
      ...SHADOWS.map((shadow) => `      --${shadow}-shadow: ${theme.shadows[shadow][mode]};`),
      // The charts light their marks' tops by it, so a flat brand (0) draws flat on native too.
      `      --material-highlight-share: ${theme.materials.highlight[mode]};`,
      ...Object.entries(theme.palette).map(([name, token]) => `      --${name}: ${token[mode]};`),
      ...Object.entries(syntaxColours(theme, mode)).map(
        ([role, hex]) => `      --syntax-${role}: ${hex};`,
      ),
      ...Object.entries(surfaceVariables(theme, mode, "native")).map(
        ([name, value]) => `      ${name}: ${value};`,
      ),
      "    }",
    ].join("\n");

  return `${[
    `/* Generated by @stackra/tokens from the "${theme.name}" theme: change the theme, not this file. */`,
    `@theme {\n${[
      `  --radius: ${theme.radius.base};`,
      `  --field-radius: ${theme.radius.field};`,
      // The pill role as the web's (`rounded-[var(--radius-pill)]`), with a theme's `radius.steps.pill` winning.
      `  --radius-pill: ${px(native.radius["pill"] ?? 9999)};`,
      `  --field-border-width: ${theme.layout.fieldBorderWidth};`,
      // Uniwind's spacing unit, so the density of native utilities follows the theme as on the web.
      `  --spacing: ${theme.layout.spacing};`,
      `  --font-display: ${firstFamily(fontStackOf(theme, "display"))};`,
      `  --font-display-arabic: ${firstFamily(fontStackOf(theme, "displayArabic"))};`,
      // The type scale and the named sizes as Uniwind utilities (`text-3xs`, `w-drawer-sm`), in px as native takes.
      ...Object.entries(native.typeScale).flatMap(([name, step]) => [
        `  --text-${name}: ${px(step.fontSize)};`,
        `  --text-${name}--line-height: ${px(step.lineHeight)};`,
      ]),
      ...Object.entries(native.sizes).map(([name, size]) => `  --spacing-${name}: ${px(size)};`),
    ].join("\n")}\n}`,
    ...(palette.length === 0
      ? []
      : [
          `@theme inline static {\n${palette.map((name) => `  --color-${name}: var(--${name});`).join("\n")}\n}`,
        ]),
    `@layer theme {\n  :root {\n${variant("light")}\n\n${variant("dark")}\n  }\n}`,
    ...HEROUI_TYPOGRAPHY_TOKENS.flatMap(({ type, token }) => {
      const latin = theme.typography[token];
      const arabic = theme.typography[`${token}-ar`];
      return [
        ...(latin ? [`.text__root--type-${type} {\n${absoluteStyle(latin).join("\n")}\n}`] : []),
        ...(arabic ? [`.type-${token}-ar {\n${absoluteStyle(arabic).join("\n")}\n}`] : []),
      ];
    }),
  ].join("\n\n")}\n`;
}
