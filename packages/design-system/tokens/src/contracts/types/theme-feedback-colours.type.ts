/**
 * Stackra file contract:
 * Purpose: `ThemeFeedbackColours`, the colours of one feedback status (STA-3748): its mark (the icon or dot), the text
 *          of its title, the soft fill of a notice, toast or chip, and the one edge of a notice. Rendered as
 *          `--feedback-<status>`, `--feedback-<status>-text`, `--feedback-<status>-fill` and `--feedback-<status>-edge`.
 * Boundary: types only; a status is never colour alone: @stackra/ui gives each one an icon and a word.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748 (the feedback family as a theme default).
 */
import type { ThemeColourRef } from "#contracts/types/theme-colour-ref.type";

/** One status's colours in the feedback family. */
export interface ThemeFeedbackColours {
  /** The status mark: its icon or dot; 3:1 on the surface and on its fill. */
  readonly mark: ThemeColourRef;
  /** The title text; 4.5:1 on the surface and on its fill. */
  readonly text: ThemeColourRef;
  /** The soft fill of a notice, a toast or a chip of this status. */
  readonly fill: ThemeColourRef;
  /** The one fine edge of a notice; decorative, the icon and the word carry the status. */
  readonly edge: ThemeColourRef;
}
