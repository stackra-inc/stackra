/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_WIDGET_KEYS`, the typed keys of the assistant widget demo's words in
 *          `assets/lang/<locale>/assistant_widget.json`: the pretend product's name, greeting, starters and disclosure,
 *          and the scripted answer; the decisions demo's refund and past conversations.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The demo's keys. */
export const ASSISTANT_WIDGET_KEYS = keys({
  assistant_widget: {
    basics: [
      "name",
      "greeting",
      "starter_late",
      "starter_refund",
      "disclosure",
      "reasoning",
      "answer",
      "source",
    ],
    decisions: ["refund", "refund_line", "late", "refund_thread", "stock"],
  },
});
