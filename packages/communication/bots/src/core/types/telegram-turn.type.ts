/**
 * Stackra file contract:
 * Purpose: `TelegramTurn`, what `TelegramBotService#dispatch` leaves to the app after the module has done its part of
 *          an update: a linked, allowed member's message or tap for the app's own commands, or nothing (the module
 *          answered it: a link prompt, the generic not-allowed reply, `/unlink`, or a group chat it ignores).
 * Boundary: a type only. `language` is the link's language, the one to answer in.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */
import type { TelegramLink } from "#contracts/types/telegram-link.type";
import type { TelegramUpdate } from "#contracts/types/telegram-update.type";

/** The app's share of an update. */
export type TelegramTurn =
  | {
      readonly kind: "member";
      readonly link: TelegramLink;
      readonly update: TelegramUpdate;
      readonly language: string;
    }
  | { readonly kind: "handled" };
