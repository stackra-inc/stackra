/**
 * Stackra file contract:
 * Purpose: `TELEGRAM_CALLBACK_DATA_MAX_BYTES`, the longest callback data Telegram accepts on a button: 64 bytes.
 * Boundary: a constant only; `callbackButton` refuses longer data before Telegram would.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#inlinekeyboardbutton
 */

/** 64 bytes, Telegram's limit. */
export const TELEGRAM_CALLBACK_DATA_MAX_BYTES = 64;
