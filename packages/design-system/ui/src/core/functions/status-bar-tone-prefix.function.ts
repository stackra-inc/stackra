/**
 * Stackra file contract:
 * Purpose: `statusBarTonePrefix`, the words a StatusBar item's tone puts before the item's own ("Warning:", "Error:"):
 *          the feedback family's word for the tone (STA-3748) in the `ui::status_bar.tone` pattern, so a state the item
 *          shows in colour is also said. Nothing for `default` and `accent`, which read as plain information.
 * Boundary: pure: the caller passes its translator (`useUiText()`). Internal, not in the `.` barrel: the web StatusBar
 *           imports it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0080; ADR 0403; STA-3748 (the feedback family); STA-3811 (G4); WCAG 2.2 SC 1.4.1.
 */
import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import { FEEDBACK_KEYS } from "#core/constants/feedback-keys.constant";
import { STATUS_BAR_KEYS } from "#core/constants/status-bar-keys.constant";
import type { CatalogueText } from "#core/types/catalogue-text.type";

/**
 * The words before a toned item's own.
 *
 * @param t - the translator of the package's words
 * @param tone - the item's tone
 * @returns the tone's word in the prefix pattern ("Warning:"), or `undefined` for `default` and `accent`
 * @example
 * statusBarTonePrefix(t, "danger"); // "Error:"
 */
export function statusBarTonePrefix(t: CatalogueText, tone: FeedbackTone): string | undefined {
  if (tone === "default" || tone === "accent") return undefined;
  return t(STATUS_BAR_KEYS.ui.status_bar.tone, { tone: t(FEEDBACK_KEYS.ui.feedback[tone]) });
}
