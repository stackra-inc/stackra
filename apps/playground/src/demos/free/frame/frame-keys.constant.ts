/**
 * Stackra file contract:
 * Purpose: `FRAME_KEYS`, the typed keys of the web Frame demos' words in `assets/lang/<locale>/frame.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The frame namespace's keys; `arabic` holds the right-to-left demo's words, Arabic in every locale. */
export const FRAME_KEYS = keys({
  frame: {
    _: [
      "invoices",
      "starter",
      "growth",
      "scale",
      "paid",
      "due",
      "subscription",
      "plan",
      "active",
      "renews",
      "manage",
      "revenue",
      "revenue_change",
    ],
    arabic: ["subscription", "plan", "active", "renews", "invoices", "growth", "due"],
  },
});
