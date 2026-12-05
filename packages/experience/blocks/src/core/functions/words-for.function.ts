/**
 * Stackra file contract:
 * Purpose: `wordsFor(words, locale, fallback?)`, the product's own words (the assistant's name, greeting, a starter,
 *          the disclosure) in the reader's locale: the exact BCP 47 tag, then its language, then the configured default
 *          language, then the first locale the product wrote.
 * Boundary: pure. Product words come from `AssistantPublicConfig` (`LOCALIZED_WORDS_SCHEMA`); the kit's own words come
 *           from the catalogues, never from here (ADR 0538 decision 36).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 31); ADR 0305 (lang conventions: BCP 47 case).
 */

/**
 * The words for `locale`, or `undefined` when there are none.
 *
 * @param words - the product's words by locale (`{ en: "Sage", ar: "حكيم" }`).
 * @param locale - the reader's locale (`ar-SA`).
 * @param fallback - the configured default language (`identity.languages.default`).
 * @example
 * wordsFor({ en: "Sage", ar: "حكيم" }, "ar-SA"); // "حكيم"
 */
export function wordsFor(
  words: Readonly<Record<string, string>> | undefined,
  locale: string,
  fallback?: string,
): string | undefined {
  if (words === undefined) return undefined;
  const language = locale.split("-")[0] ?? locale;
  for (const tag of [locale, language, fallback]) {
    if (tag !== undefined && words[tag] !== undefined) return words[tag];
  }
  return Object.values(words)[0];
}
