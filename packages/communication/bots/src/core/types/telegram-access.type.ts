/**
 * Stackra file contract:
 * Purpose: `TelegramAccess`, the dashboard settings the bot module applies on each call: the allow-list switch and its
 *          entries, and the link code's lifetime and single use.
 * Boundary: a type only; the node layer resolves `BotsSettings` for the scope and passes this to the isomorphic
 *           services, so they read no settings store themselves.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the allow-list switch and the code's 10 minutes and single use are settings).
 */

/** The resolved bot settings. */
export interface TelegramAccess {
  /** Whether only listed accounts may use the bot. */
  readonly allowListOn: boolean;

  /** Member user ids or Telegram user ids allowed while the switch is on; `*` allows everyone. */
  readonly allowList: readonly string[];

  /** How long a link code stays valid, in minutes. */
  readonly linkCodeMinutes: number;

  /** Whether a link code works once only. */
  readonly linkCodeSingleUse: boolean;
}
