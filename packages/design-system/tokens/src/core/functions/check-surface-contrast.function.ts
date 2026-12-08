/**
 * Stackra file contract:
 * Purpose: `checkSurfaceContrast`, the contrast check of a theme's surface ladder and feedback family (STA-3748), light and
 *          dark: text and muted text hold 4.5:1 on the ground, on a surface and on a hovered, chosen and pressed row;
 *          the focus ring holds 3:1 on the ground, a surface and a chosen row; each feedback status's text holds 4.5:1
 *          and its mark 3:1 on a surface, on its own fill and on the overlay a toast floats on. Each colour is measured
 *          as painted: the fill over the surface over the page ground.
 * Boundary: pure; reports, never throws. The ladder's edges and hairlines are decorative and carry no minimum here
 *           (`surfaceFigures` measures them so a test can pin them). A theme with no `surfaces` or `feedback` is checked
 *           with `SURFACE_LADDER` and `FEEDBACK_FAMILY`, as it renders.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decision 4: check what is painted); WCAG 2.2 SC 1.4.3 and 1.4.11; STA-3748.
 */
import { FeedbackStatus } from "#contracts/enums/feedback-status.enum";
import type { Theme } from "#contracts/types/theme.type";
import type { ThemeColourRef } from "#contracts/types/theme-colour-ref.type";
import type { ThemeFinding } from "#contracts/types/theme-finding.type";
import { FEEDBACK_FAMILY } from "#core/constants/feedback-family.constant";
import { SURFACE_LADDER } from "#core/constants/surface-ladder.constant";
import { stackedRatio } from "#core/functions/stacked-ratio.function";

const MODES = ["light", "dark"] as const;

/** A colour reference as a finding names it: the name, or `mix(<one> <share>%, <two>)`. */
const nameOf = (ref: ThemeColourRef) =>
  typeof ref === "string" ? ref : `mix(${ref.from} ${ref.share}%, ${ref.with})`;

/**
 * The findings of `theme`'s ladder and family: a `contrast_too_low` for each pair under its minimum in a scheme, and a
 * `colour_not_measurable` for each pair a colour of which is missing.
 *
 * @param theme - the theme to check
 * @returns the findings; empty when every pair holds in light and dark
 * @example
 * checkSurfaceContrast(STACKRA_THEME); // []
 */
export function checkSurfaceContrast(theme: Theme): ThemeFinding[] {
  const ladder = theme.surfaces ?? SURFACE_LADDER;
  const family = theme.feedback ?? FEEDBACK_FAMILY;
  const ground = [ladder.ground];
  const surface = ["surface", ...ground];
  const overlay = ["overlay", ...ground];
  /** Each pair: what is drawn, the grounds under it (top first), its minimum and the name a finding uses. */
  const pairs: { fg: ThemeColourRef; on: ThemeColourRef[]; min: 4.5 | 3; name: string }[] = [];
  const text = (fg: ThemeColourRef, on: ThemeColourRef[], name: string) =>
    pairs.push({ fg, on, min: 4.5, name });
  const mark = (fg: ThemeColourRef, on: ThemeColourRef[], name: string) =>
    pairs.push({ fg, on, min: 3, name });

  text("foreground", ground, "ground");
  text("muted", ground, "ground");
  text("surface-foreground", surface, "surface");
  text("muted", surface, "surface");
  for (const rung of ["rowHover", "rowSelected", "rowPressed"] as const) {
    text("surface-foreground", [ladder[rung], ...surface], rung);
    text("muted", [ladder[rung], ...surface], rung);
  }
  mark("focus", ground, "ground");
  mark("focus", surface, "surface");
  mark("focus", [ladder.rowSelected, ...surface], "rowSelected");

  for (const status of FeedbackStatus) {
    const { text: words, mark: icon, fill } = family[status];
    for (const [on, name] of [
      [surface, "surface"],
      [[fill, ...surface], `feedback.${status}.fill`],
      [overlay, "overlay"],
    ] as const) {
      text(words, [...on], name);
      mark(icon, [...on], name);
    }
  }

  return pairs.flatMap(({ fg, on, min, name }) =>
    MODES.flatMap((mode): ThemeFinding[] => {
      const ratio = stackedRatio(theme, fg, on, mode);
      const pair = { fg: nameOf(fg), bg: name, min };
      if (ratio === undefined)
        return [
          {
            code: "colour_not_measurable",
            layer: theme.name,
            path: pair.fg,
            mode,
            detail: `${pair.fg} on ${name} cannot be measured in ${mode}: a colour is missing, or the page under it is translucent`,
            pair,
          },
        ];
      if (ratio >= min) return [];
      return [
        {
          code: "contrast_too_low",
          layer: theme.name,
          path: pair.fg,
          mode,
          detail: `${pair.fg} on ${name} is ${ratio.toFixed(2)}:1 in ${mode}, under ${min}:1`,
          pair,
          ratio: Math.floor(ratio * 100) / 100,
        },
      ];
    }),
  );
}
