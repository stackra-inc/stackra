/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_DRAFT_REVIEW_KEYS`, the typed keys of the web assistant-draft-review demos' words in `assets/lang/<locale>/assistant_draft_review.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The assistant_draft_review namespace's keys. */
export const ASSISTANT_DRAFT_REVIEW_KEYS = keys({
  assistant_draft_review: [
    "before",
    "after",
    "accepted",
    "again",
    "working",
    "working_title",
    "error",
    "error_title",
  ],
});
