/**
 * Stackra file contract:
 * Purpose: `TelegramDelivery`, the outcome of one webhook delivery: accepted (with the update to act on), a duplicate
 *          of an update already taken, or ignored (a body that is not an update, or too large).
 * Boundary: a type only. Every outcome is answered 200 to Telegram, so it never retries a delivery the host has
 *           seen; a refused secret token is a thrown refusal instead.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */
import type { TelegramUpdate } from "#contracts/types/telegram-update.type";

/** What happened to a delivery. */
export type TelegramDelivery =
  | { readonly outcome: "accepted"; readonly update: TelegramUpdate }
  | { readonly outcome: "duplicate"; readonly updateId: number }
  | { readonly outcome: "ignored" };
