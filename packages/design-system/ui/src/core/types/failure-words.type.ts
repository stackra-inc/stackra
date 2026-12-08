/**
 * Stackra file contract:
 * Purpose: `FailureWords`, the catalogue keys of a failure's words: its kind's title and description, and its next
 *          step's label when it has a step.
 * Boundary: types only; `failureWordsOf` picks them and the components format them in the reader's language.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0080 (typed i18n keys); STA-3746.
 */
import type { I18nKey } from "@stackra/i18n";

/** The keys of a failure's words. */
export interface FailureWords {
  /** What happened, in a few words. */
  readonly title: I18nKey;
  /** What to do about it, in one sentence. */
  readonly description: I18nKey;
  /** The next step's label; absent when the step is `none`. */
  readonly step?: I18nKey | undefined;
}
