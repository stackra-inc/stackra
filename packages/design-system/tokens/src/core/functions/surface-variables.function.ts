/**
 * Stackra file contract:
 * Purpose: `surfaceVariables`, the surface ladder's and the feedback family's custom properties of a theme in one
 *          scheme (STA-3748): `--ground`, `--surface-edge`, `--surface-hairline`, `--surface-row-hover`, `-selected`,
 *          `-pressed`, then `--feedback-<status>`, `-text`, `-fill` and `-edge` for each feedback status. A theme that
 *          sets no `surfaces` or `feedback` gets `SURFACE_LADDER` and `FEEDBACK_FAMILY`. On the web every name is
 *          written as `var(--<name>)`; native resolves regions and HeroUI's derivations (`nativeColourCss`).
 * Boundary: pure; validates nothing (`defineTheme` does). The values reference the theme's own properties, so they are
 *           written in each scheme's block and recompute under a nested `[data-theme]` as the regions do.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748 (the surface ladder and the feedback family).
 */
import { FeedbackStatus } from "#contracts/enums/feedback-status.enum";
import type { Theme } from "#contracts/types/theme.type";
import type { ThemeFeedbackColours } from "#contracts/types/theme-feedback-colours.type";
import type { ThemeSurfaces } from "#contracts/types/theme-surfaces.type";
import { FEEDBACK_FAMILY } from "#core/constants/feedback-family.constant";
import { FEEDBACK_VARIABLE_SUFFIXES } from "#core/constants/feedback-variable-suffixes.constant";
import { SURFACE_LADDER } from "#core/constants/surface-ladder.constant";
import { SURFACE_LADDER_VARIABLES } from "#core/constants/surface-ladder-variables.constant";
import { colourRefCss } from "#core/functions/colour-ref-css.function";
import { nativeColourCss } from "#core/functions/native-colour-css.function";

/**
 * The ladder's and the family's properties of `theme` in `mode`, keyed by property name with its `--`.
 *
 * @param theme - the theme being rendered
 * @param mode - the colour scheme
 * @param platform - `web` (the default) writes names as `var()`; `native` resolves them for Uniwind
 * @returns the properties, in the order the stylesheets write them
 * @example
 * surfaceVariables(STACKRA_THEME, "light")["--ground"]; // "var(--background)"
 */
export function surfaceVariables(
  theme: Theme,
  mode: "light" | "dark",
  platform: "web" | "native" = "web",
): Record<string, string> {
  const write = (name: string) =>
    platform === "web" ? `var(--${name})` : nativeColourCss(theme, name, mode);
  const ladder = theme.surfaces ?? SURFACE_LADDER;
  const family = theme.feedback ?? FEEDBACK_FAMILY;
  return {
    ...Object.fromEntries(
      (Object.keys(SURFACE_LADDER_VARIABLES) as (keyof ThemeSurfaces)[]).map((rung) => [
        `--${SURFACE_LADDER_VARIABLES[rung]}`,
        colourRefCss(ladder[rung], write),
      ]),
    ),
    ...Object.fromEntries(
      FeedbackStatus.flatMap((status) =>
        (Object.keys(FEEDBACK_VARIABLE_SUFFIXES) as (keyof ThemeFeedbackColours)[]).map((part) => [
          `--feedback-${status}${FEEDBACK_VARIABLE_SUFFIXES[part]}`,
          colourRefCss(family[status][part], write),
        ]),
      ),
    ),
  };
}
