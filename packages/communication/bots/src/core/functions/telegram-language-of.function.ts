/**
 * Stackra file contract:
 * Purpose: `telegramLanguageOf`, the bot's language for a Telegram user: the primary subtag of their app's
 *          `language_code` when the bot speaks it (`ar-EG` gives `ar`), otherwise the first supported language.
 * Boundary: a pure function; `supported` is `BotsConfig.telegramLanguages` (English and Arabic by default).
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */

/**
 * The language to answer in.
 *
 * @example
 * telegramLanguageOf("ar-EG", ["en", "ar"]); // "ar"
 */
export function telegramLanguageOf(
  languageCode: string | undefined,
  supported: readonly string[],
): string {
  const primary = (languageCode ?? "").toLowerCase().split("-")[0] ?? "";
  return supported.includes(primary) ? primary : (supported[0] ?? "en");
}
