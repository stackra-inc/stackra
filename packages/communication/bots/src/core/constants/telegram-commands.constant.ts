/**
 * Stackra file contract:
 * Purpose: `TELEGRAM_COMMANDS`, the command menus the bot module registers, in English and Arabic: `/start` (link)
 *          and `/unlink`.
 * Boundary: data only; equal to `telegram.commands` in `assets/lang/<locale>/bots.json` (tested). An app with its own
 *           commands registers a longer menu through `TelegramWebhookService#register`.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#setmycommands
 */
import type { TelegramBotCommand } from "#contracts/types/telegram-bot-command.type";

/** The shipped menus by language. */
export const TELEGRAM_COMMANDS: Readonly<Record<string, readonly TelegramBotCommand[]>> = {
  en: [
    { command: "start", description: "Link this chat to your account" },
    { command: "unlink", description: "Unlink this chat from your account" },
  ],
  ar: [
    { command: "start", description: "ربط هذه المحادثة بحسابك" },
    { command: "unlink", description: "إلغاء ربط هذه المحادثة بحسابك" },
  ],
};
