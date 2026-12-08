/**
 * Stackra file contract:
 * Purpose: `SURFACE_VARIABLE_NAMES`, every custom property the surface ladder and the feedback family write (without
 *          `--`), in the order the stylesheets write them: the ladder's six rungs, then each feedback status's mark,
 *          text, fill and edge.
 * Boundary: names only; the renderers register each as a Tailwind or Uniwind colour, `defineTheme` keeps a palette
 *           entry or a region from writing one of them twice, and the stylesheet tests strip them to compare the rest
 *           with the release they pin.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748.
 */
import { FeedbackStatus } from "#contracts/enums/feedback-status.enum";
import type { ThemeFeedbackColours } from "#contracts/types/theme-feedback-colours.type";
import { FEEDBACK_VARIABLE_SUFFIXES } from "#core/constants/feedback-variable-suffixes.constant";
import { SURFACE_LADDER_VARIABLES } from "#core/constants/surface-ladder-variables.constant";

/** The ladder's and the family's property names. */
export const SURFACE_VARIABLE_NAMES: readonly string[] = Object.freeze([
  ...Object.values(SURFACE_LADDER_VARIABLES),
  ...FeedbackStatus.flatMap((status) =>
    (Object.keys(FEEDBACK_VARIABLE_SUFFIXES) as (keyof ThemeFeedbackColours)[]).map(
      (part) => `feedback-${status}${FEEDBACK_VARIABLE_SUFFIXES[part]}`,
    ),
  ),
]);
