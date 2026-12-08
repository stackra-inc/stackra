/**
 * Stackra file contract:
 * Purpose: `dateOf`: an ISO 8601 timestamp as a medium date in a browser locale (Latin digits in Arabic, as the
 *          brand's numerals).
 * Boundary: pure.
 * Runtime: worker
 * Governing contract: ADR 0453; ADR 0297 (locales); STA-1608; STA-3774.
 */
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/**
 * A date in a locale.
 *
 * @example
 * dateOf("2026-12-08T10:00:00.000Z", "en"); // "Dec 8, 2026"
 */
export const dateOf = (iso: string, locale: BrowseLocale): string =>
  new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en", { dateStyle: "medium" }).format(
    new Date(iso),
  );
