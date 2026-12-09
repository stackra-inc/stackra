/**
 * Stackra file contract:
 * Purpose: `ogLocale`, a BCP 47 language code (`en`, `ar`, `ar-SA`) as the Open Graph protocol writes a locale
 *          (`language_TERRITORY`: `en_US`, `ar_AR`, `ar_SA`). A code with a region keeps it; a bare language takes the
 *          territory the share targets read for it (Facebook's list: `ar_AR` for Arabic, `en_US` for English), else
 *          its own code in capitals.
 * Boundary: a pure function. It never validates that a territory exists; it only reshapes the code.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); the Open Graph protocol (og:locale); STA-3788.
 */

/** The territory a bare language takes, where it is not the language's own code in capitals. */
const TERRITORY: Readonly<Record<string, string>> = {
  ar: "AR",
  en: "US",
  ja: "JP",
  ko: "KR",
  pt: "BR",
  zh: "CN",
  he: "IL",
  fa: "IR",
  ur: "PK",
  hi: "IN",
  sv: "SE",
  da: "DK",
  el: "GR",
  cs: "CZ",
  uk: "UA",
  vi: "VN",
};

/**
 * `code` as an Open Graph locale.
 *
 * @example
 * ogLocale("en"); // "en_US"
 * ogLocale("ar"); // "ar_AR"
 * ogLocale("ar-SA"); // "ar_SA"
 * @throws TypeError when `code` is not a language code (two or three letters, an optional region).
 */
export function ogLocale(code: string): string {
  const match = /^([a-z]{2,3})(?:[-_]([a-z]{2}|\d{3}))?$/i.exec(code.trim());
  if (match === null) throw new TypeError(`${JSON.stringify(code)} is not a language code`);
  const language = (match[1] ?? "").toLowerCase();
  const region = match[2]?.toUpperCase() ?? TERRITORY[language] ?? language.toUpperCase();
  return `${language}_${region}`;
}
