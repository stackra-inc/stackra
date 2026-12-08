/**
 * Stackra file contract:
 * Purpose: `TELEGRAM_WORDS`, the shipped texts the bot module sends, in English and Arabic.
 * Boundary: data only; equal to `telegram.replies` in `assets/lang/en/bots.json` and `assets/lang/ar/bots.json`
 *           (tested), so the console's translators and the bot read the same words. `/start` in the Arabic texts is
 *           preceded by a left-to-right mark, so the command keeps its slash on the left in a right-to-left line.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */
import type { TelegramWords } from "#core/types/telegram-words.type";

/** The shipped words. */
export const TELEGRAM_WORDS: TelegramWords = {
  en: {
    link_prompt:
      "To use this bot, link it to your account: open the link below while you are signed in. It works once and expires after {minutes} minutes.",
    link_button: "Link my account",
    link_unavailable: "Linking is not set up yet. Please try again later.",
    linked: "Your Telegram account is now linked.",
    unlinked: "Your Telegram account is no longer linked. Send /start to link it again.",
    unlink_prompt:
      "To unlink this chat, open your account's Telegram page below while you are signed in and choose Unlink.",
    unlink_button: "Open my Telegram settings",
    not_linked: "Link your account first: send /start.",
    not_allowed: "This bot is not available to you yet.",
  },
  ar: {
    link_prompt:
      "لاستخدام هذا البوت، اربطه بحسابك: افتح الرابط أدناه وأنت مسجّل الدخول. يعمل الرابط مرة واحدة وتنتهي صلاحيته بعد {minutes} دقيقة.",
    link_button: "ربط حسابي",
    link_unavailable: "ربط الحساب غير مُعدّ بعد. يُرجى المحاولة لاحقًا.",
    linked: "تم ربط حسابك في تيليجرام.",
    unlinked: "تم إلغاء ربط حسابك في تيليجرام. أرسل ‎/start لربطه من جديد.",
    unlink_prompt:
      "لإلغاء ربط هذه المحادثة، افتح صفحة تيليجرام في حسابك أدناه وأنت مسجّل الدخول واختر إلغاء الربط.",
    unlink_button: "فتح إعدادات تيليجرام",
    not_linked: "اربط حسابك أولًا: أرسل ‎/start.",
    not_allowed: "هذا البوت غير متاح لك حاليًا.",
  },
};
