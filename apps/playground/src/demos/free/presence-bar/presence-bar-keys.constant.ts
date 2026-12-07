/**
 * Stackra file contract:
 * Purpose: `PRESENCE_BAR_KEYS`, the typed keys of the web PresenceBar demos' words in
 *          `assets/lang/<locale>/presence_bar.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The presence_bar namespace's keys. */
export const PRESENCE_BAR_KEYS = keys({
  presence_bar: ["label", "share", "following", "following_none", "cursors_on", "cursors_off"],
});
