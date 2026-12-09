/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_GHOST_TEXT_KEYS`, the typed keys of the web assistant-ghost-text demos' words in `assets/lang/<locale>/assistant_ghost_text.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The assistant_ghost_text namespace's keys. */
export const ASSISTANT_GHOST_TEXT_KEYS = keys({
  assistant_ghost_text: ["label", "text", "suggestion", "again", "kept"],
});
