/**
 * Stackra file contract:
 * Purpose: `heroToneOf`, the HeroUI colour a feedback tone paints with (STA-3748): the five shared tones as they are,
 *          and `default` (neutral) for `ai` and `loading`, which have no colour of their own, so HeroUI's `status`,
 *          `variant` and `color` props only ever get a value they know.
 * Boundary: pure; internal, not in the `.` barrel: the components import it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI on web and native); STA-3748.
 */
import type { Tone } from "@stackra/contracts";

import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";

/**
 * The HeroUI tone of `tone`.
 * @param tone - a feedback tone
 * @returns the tone itself for the five shared tones, `default` for `ai` and `loading`
 * @example
 * heroToneOf("ai"); // "default"
 */
export function heroToneOf(tone: FeedbackTone): Tone {
  return tone === "ai" || tone === "loading" ? "default" : tone;
}
