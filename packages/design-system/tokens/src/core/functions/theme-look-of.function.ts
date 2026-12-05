/**
 * Stackra file contract:
 * Purpose: the look a theme asks for: `line` only when `layout.look` is exactly `"line"`, `filled` for a theme that
 *          leaves it out and for any other value, so a theme that skipped `defineTheme` (a hand-built object, a
 *          document read without a check) can never switch the line rules on by accident.
 * Boundary: pure; reads one field and writes nothing. `defineTheme` and `parseThemeJson` refuse an unknown look; this
 *           reader is the fallback for what they never saw.
 * Runtime: isomorphic
 * Governing contract: ADR 0537 (decision 5, the line look); ADR 0302 (Stackra Design System).
 */
import type { Theme } from "#contracts/types/theme.type";
import type { ThemeLook } from "#contracts/types/theme-look.type";

/**
 * The look of `theme`.
 * @param theme - any theme, checked or not
 * @returns `line` when the theme asks for it, `filled` otherwise
 */
export function themeLookOf(theme: Theme): ThemeLook {
  return theme.layout.look === "line" ? "line" : "filled";
}
