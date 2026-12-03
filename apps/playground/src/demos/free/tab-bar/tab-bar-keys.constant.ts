/**
 * Stackra file contract:
 * Purpose: `TAB_BAR_KEYS`, the typed keys of the web Tab bar demos' words in `assets/lang/<locale>/tab_bar.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The demos' keys. */
export const TAB_BAR_KEYS = keys({
  tab_bar: {
    main: ["label", "home", "orders", "products", "alerts", "settings"],
    three: ["label", "home", "orders", "alerts"],
    fixed: ["label", "home", "orders", "alerts"],
    docked: ["label", "home", "orders", "products", "alerts", "settings"],
    arabic: ["label", "home", "orders", "products", "alerts", "settings"],
  },
});
