/**
 * Stackra file contract:
 * Purpose: `colourRefCss`, a surface-ladder or feedback-family colour (`ThemeColourRef`) as a CSS value: a name through
 *          the given writer (`var(--<name>)` on the web), a mix as `color-mix(in oklab, <one> <share>%, <two>[ <share>%])`.
 * Boundary: pure; validates nothing (`defineTheme` keeps names kebab-case and shares 0 to 100). `transparent` is
 *           written as the keyword.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); CSS Color 5 (`color-mix`); STA-3748.
 */
import type { ThemeColourRef } from "#contracts/types/theme-colour-ref.type";

/**
 * The CSS value of `ref`.
 *
 * @param ref - a painted name or a mix of two
 * @param nameCss - writes one painted name; the web writes `var(--<name>)`, native resolves regions and derivations
 * @returns the CSS value
 * @example
 * colourRefCss({ from: "selection", share: 45, with: "surface" }, (name) => `var(--${name})`);
 * // "color-mix(in oklab, var(--selection) 45%, var(--surface))"
 */
export function colourRefCss(ref: ThemeColourRef, nameCss: (name: string) => string): string {
  const write = (name: string) => (name === "transparent" ? "transparent" : nameCss(name));
  if (typeof ref === "string") return write(ref);
  const other =
    ref.withShare === undefined ? write(ref.with) : `${write(ref.with)} ${ref.withShare}%`;
  return `color-mix(in oklab, ${write(ref.from)} ${ref.share}%, ${other})`;
}
