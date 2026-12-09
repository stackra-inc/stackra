/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_STATUS_LINE_KEYS`, the typed keys of the web assistant-status-line demos' words in `assets/lang/<locale>/assistant_status_line.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The assistant_status_line namespace's keys. */
export const ASSISTANT_STATUS_LINE_KEYS = keys({
  assistant_status_line: ["stopped", "retried"],
});
