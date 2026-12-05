/**
 * Stackra file contract:
 * Purpose: `foldTranscript(text)`, a reference or a transcript folded the way the bake-off compares words: Arabic-Indic
 *          and Persian digits as ASCII, punctuation and symbols (Arabic and Latin) as spaces, Latin lowercased, then
 *          `@stackra/i18n`'s `normalizeArabic` (diacritics and tatweel removed, alef, hamza, ya and ta marbuta forms
 *          folded, the article `ال` stripped).
 * Boundary: pure; the one Arabic normaliser stays `@stackra/i18n`'s (ADR 0080 note of 2026-10-24), and this adds only
 *           what scoring needs on top. Both sides of a comparison are folded alike, so a provider is not charged an
 *           error for spelling a dialect varies on; it never translates or drops a word.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5: the Arabic bake-off); ADR 0080 (one Arabic normaliser); STA-3330.
 */
import { normalizeArabic } from "@stackra/i18n";

/** Arabic-Indic and Persian digits. */
const EASTERN_DIGITS = /[٠-٩۰-۹]/gu;

/** Punctuation and symbols of any script. */
const MARKS = /[\p{P}\p{S}]/gu;

/**
 * The folded text.
 *
 * @param text - a reference or a transcript.
 * @returns the text as the bake-off compares it.
 * @example
 * foldTranscript("أَهلاً، ٣"); // "اهلا 3"
 */
export function foldTranscript(text: string): string {
  const plain = text
    .replaceAll(EASTERN_DIGITS, (digit) => String((digit.codePointAt(0) ?? 0) & 0x0f))
    .replaceAll(MARKS, " ")
    .toLowerCase();
  return normalizeArabic(plain);
}
