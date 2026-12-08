/**
 * Stackra file contract:
 * Purpose: `localizedTextOf`, the text of a `LocalizedText` in a locale: the exact locale's (`ar-EG`), else its
 *          language's (`ar`), else English, else the first one written, else an empty string.
 * Boundary: pure; it never translates, it only picks among the texts the data carries.
 * Runtime: isomorphic
 * Governing contract: ADR 0403 (seven languages, English the fallback); ADR 0302 (decision 3); STA-3735.
 */
import type { LocalizedText } from "#contracts/types/localized-text.type";

/**
 * A localized text in the given locale.
 *
 * @example
 * localizedTextOf({ en: "Done", ar: "تم" }, "ar-EG"); // "تم"
 * localizedTextOf({ en: "Done", ar: "تم" }, "fr"); // "Done"
 *
 * @param text - the text per locale, or null
 * @param locale - a BCP 47 locale, such as `ar` or `en-GB`
 * @returns the best text for the locale, or `""` when there is none
 */
export function localizedTextOf(text: LocalizedText | null | undefined, locale: string): string {
  if (text == null) return "";
  const exact = text[locale];
  if (exact !== undefined && exact !== "") return exact;
  // The language subtag: `ar` for `ar-EG`, `en` for `en-GB`.
  const language = locale.split("-")[0]?.toLowerCase() ?? "";
  const byLanguage = text[language];
  if (byLanguage !== undefined && byLanguage !== "") return byLanguage;
  const english = text["en"];
  if (english !== undefined && english !== "") return english;
  return Object.values(text).find((value) => value !== "") ?? "";
}
