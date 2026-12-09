/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_COLLECTION_TOOLS_KEYS`, the typed keys of the web assistant-collection-tools demos' words in `assets/lang/<locale>/assistant_collection_tools.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The assistant_collection_tools namespace's keys. */
export const ASSISTANT_COLLECTION_TOOLS_KEYS = keys({
  assistant_collection_tools: ["label", "screen", "hint", "filled"],
});
