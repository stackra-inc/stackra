/**
 * Stackra file contract:
 * Purpose: the live-region attributes a message of a tone carries, so an Alert and a Toast on either runtime announce
 *          a failure at once and good news politely from one rule; the feedback family's `ai` and `loading` (STA-3748)
 *          are polite.
 * Boundary: pure; reads `FEEDBACK_BY_TONE` and nothing else. Internal, not in the `.` barrel: the components import it
 *           by path. React Native reads `role` and `aria-live` as it reads them on the web.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0312 (decision 3); WCAG 2.2 SC 4.1.3 (status messages); STA-3748.
 */
import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import type { LiveRegion } from "#core/types/live-region.type";

/**
 * The live-region attributes of a tone.
 * @param tone - the tone of the message
 * @returns `alert` and `assertive` for warning and danger, `status` and `polite` for the other tones
 */
export function liveRegionOf(tone: FeedbackTone): LiveRegion {
  const { role } = FEEDBACK_BY_TONE[tone];
  return { role, "aria-live": role === "alert" ? "assertive" : "polite" };
}
