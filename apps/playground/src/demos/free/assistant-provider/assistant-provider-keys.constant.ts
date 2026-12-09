/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_PROVIDER_KEYS`, the typed keys of the web assistant-provider demos' words in `assets/lang/<locale>/assistant_provider.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The assistant_provider namespace's keys. */
export const ASSISTANT_PROVIDER_KEYS = keys({
  assistant_provider: ["screen", "label", "text", "switch", "off"],
});
