/**
 * Stackra file contract:
 * Purpose: `TelegramWords`, the texts the bot module itself sends, by language code (`TelegramReplyWords` each).
 * Boundary: a type only. `{minutes}` in `link_prompt` is replaced with the code's lifetime. The shipped texts are
 *           `TELEGRAM_WORDS` (English and Arabic, equal to `assets/lang/<locale>/bots.json` `telegram.replies`,
 *           tested); a host passes its own to `TelegramBotService` to change them.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */

import type { TelegramReplyWords } from "#core/types/telegram-reply-words.type";

/** The texts by language code. */
export type TelegramWords = Readonly<Record<string, TelegramReplyWords>>;
