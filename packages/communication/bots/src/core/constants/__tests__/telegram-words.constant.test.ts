/**
 * Stackra file contract:
 * Purpose: unit tests of `TELEGRAM_WORDS` and `TELEGRAM_COMMANDS`: they equal the `telegram` texts of the English and
 *          Arabic language files, so the bot and the console's translators read the same words, and every language
 *          has every text.
 * Boundary: test only; reads the package's language files.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3700.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { TELEGRAM_COMMANDS } from "#core/constants/telegram-commands.constant";
import { TELEGRAM_WORDS } from "#core/constants/telegram-words.constant";

/** The `telegram` section of one language file. */
function telegramOf(locale: string): {
  replies: Record<string, string>;
  commands: Record<string, string>;
} {
  const file = new URL(`../../../../assets/lang/${locale}/bots.json`, import.meta.url);
  return (JSON.parse(readFileSync(file, "utf8")) as { telegram: never }).telegram;
}

describe("TELEGRAM_WORDS and TELEGRAM_COMMANDS", () => {
  it.each(["en", "ar"])("equal the %s language file", (locale) => {
    const { replies, commands } = telegramOf(locale);
    expect(TELEGRAM_WORDS[locale]).toEqual(replies);
    expect(
      Object.fromEntries(
        (TELEGRAM_COMMANDS[locale] ?? []).map((entry) => [entry.command, entry.description]),
      ),
    ).toEqual(commands);
  });

  it("give Arabic every English text", () => {
    expect(Object.keys(TELEGRAM_WORDS["ar"] ?? {}).sort()).toEqual(
      Object.keys(TELEGRAM_WORDS["en"] ?? {}).sort(),
    );
  });
});
