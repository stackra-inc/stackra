/**
 * Stackra file contract:
 * Purpose: `catalogueTextIn(text, locale)`, a catalogue text in one locale: the exact locale, then its language (`ar` for
 *          `ar-EG`), then English.
 * Boundary: pure. The catalogue schema guarantees `en`, so the result is always a string.
 * Runtime: isomorphic
 * Governing contract: STA-3735 (English and Arabic).
 */
import type { LocalizedText } from "@stackra/contracts";

/**
 * The best match for `locale`.
 *
 * @example
 * catalogueTextIn({ en: "Done", ar: "مكتمل" }, "ar-EG"); // "مكتمل"
 */
export function catalogueTextIn(text: LocalizedText, locale: string): string {
  const language = locale.split("-")[0] ?? locale;
  return text[locale] ?? text[language] ?? text["en"] ?? "";
}
