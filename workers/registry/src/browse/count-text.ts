/**
 * Stackra file contract:
 * Purpose: `countText`: "{n} items" in a browser locale, with the singular for one.
 * Boundary: pure.
 * Runtime: worker
 * Governing contract: ADR 0297 (locales); STA-3774.
 */
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/**
 * How many items, as text.
 *
 * @example
 * countText(1, "en"); // "1 item"
 * countText(4, "en"); // "4 items"
 */
export const countText = (n: number, locale: BrowseLocale): string =>
  n === 1
    ? BROWSE_MESSAGES[locale].countOne
    : BROWSE_MESSAGES[locale].count.replace("{n}", String(n));
