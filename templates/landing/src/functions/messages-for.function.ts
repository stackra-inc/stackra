/**
 * Stackra file contract:
 * Purpose: `messagesFor(locale)`, the chrome's words for a locale tag: its base language's (`ar-EG` reads `ar`), else
 *          English.
 * Boundary: pure.
 * Runtime: browser
 * Governing contract: ADR 0268 (R15); ADR 0080.
 */
import { LANDING_MESSAGES } from "#src/constants/landing-messages.constant";
import type { LandingMessages } from "#src/types/landing-messages.type";

/**
 * The words for `locale`.
 *
 * @example
 * messagesFor("ar-EG").home; // "الرئيسية"
 */
export function messagesFor(locale: string): LandingMessages {
  const base = locale.toLowerCase().split(/[-_]/)[0] ?? "en";
  // An own key only: a tag such as `constructor` must not read an inherited member of the object.
  return Object.hasOwn(LANDING_MESSAGES, base)
    ? (LANDING_MESSAGES[base] as LandingMessages)
    : (LANDING_MESSAGES["en"] as LandingMessages);
}
