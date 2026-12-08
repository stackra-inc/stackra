/**
 * Stackra file contract:
 * Purpose: `requirementNotesOf`, the short lines a requirement shows under its title in the reader's words: the next
 *          step, the titles of the requirements that block it (listed the locale's way) and the usual wait ("Usually
 *          takes 5 days", or "5 to 30 days").
 * Boundary: pure: the translator is passed in, so the web and native parts (and their tests) share one answer. A
 *           blocking id the list does not hold shows as the id itself rather than as nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same output on web and native); ADR 0403; STA-3735.
 */
import type { RequirementItem } from "#contracts/types/requirement-item.type";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { localizedTextOf } from "#core/functions/localized-text-of.function";
import type { CatalogueText } from "#core/types/catalogue-text.type";
import type { RequirementNotes } from "#core/types/requirement-notes.type";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/**
 * A requirement's notes.
 *
 * @example
 * const notes = requirementNotesOf(item, checklist.items, "en", t);
 * notes.wait; // "Usually takes 5 to 30 days"
 *
 * @param item - the requirement
 * @param items - the store's requirements, to name the blocking ones by title
 * @param locale - the BCP 47 locale the data texts and the list are written in
 * @param t - the catalogue translator
 * @returns the next step, the blocking note and the wait, each null when it does not apply
 */
export function requirementNotesOf(
  item: RequirementItem,
  items: readonly RequirementItem[],
  locale: string,
  t: CatalogueText,
): RequirementNotes {
  const step = item.nextStep === null ? "" : localizedTextOf(item.nextStep, locale);
  const titles = item.blockedBy.map((id) => {
    const blocking = items.find((each) => each.id === id);
    return blocking === undefined ? id : localizedTextOf(blocking.title, locale) || id;
  });
  const wait = item.typicalWait;
  return {
    nextStep: step === "" ? null : t(K.next_step, { step }),
    blockedBy: titles.length === 0 ? null : t(K.blocked_by, { items: listOf(titles, locale) }),
    wait:
      wait === null
        ? null
        : wait.minDays === wait.maxDays
          ? t(K.wait_days, { days: wait.minDays })
          : t(K.wait_range, { min: wait.minDays, max: wait.maxDays }),
  };
}

/** The titles as one phrase, joined the locale's way ("A, B and C"; "أ وب وج"). */
function listOf(titles: readonly string[], locale: string): string {
  try {
    return new Intl.ListFormat(locale, { type: "conjunction" }).format(titles);
  } catch {
    // An unknown locale tag: a plain comma list still reads.
    return titles.join(", ");
  }
}
