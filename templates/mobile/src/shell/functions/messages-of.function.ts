/**
 * Stackra file contract:
 * Purpose: `messagesOf(languages)`, the shell's words for the first of the device's preferred languages the line
 *          ships (`SHELL_MESSAGES`), else English, with whether that language reads right to left.
 * Boundary: pure: language tags in (`ar-EG`, `en`), the chosen language, its direction and its words out.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2).
 */
import { RTL_LANGUAGES } from "#src/shell/constants/rtl-languages.constant";
import { SHELL_MESSAGES } from "#src/shell/constants/shell-messages.constant";
import type { ShellMessages } from "#src/shell/types/shell-messages.type";

/**
 * The shell's words for the device.
 *
 * @param languages - the device's preferred language tags, most preferred first.
 * @example
 * messagesOf(["ar-EG", "en-US"]); // { locale: "ar", rtl: true, messages: { home: "الرئيسية", … } }
 */
export function messagesOf(languages: readonly string[]): {
  readonly locale: string;
  readonly rtl: boolean;
  readonly messages: ShellMessages;
} {
  const locale =
    languages
      .map((tag) => tag.toLowerCase().split(/[-_]/)[0] ?? "")
      .find((language) => Object.hasOwn(SHELL_MESSAGES, language)) ?? "en";
  return {
    locale,
    rtl: RTL_LANGUAGES.has(locale),
    messages: SHELL_MESSAGES[locale] ?? (SHELL_MESSAGES["en"] as ShellMessages),
  };
}
