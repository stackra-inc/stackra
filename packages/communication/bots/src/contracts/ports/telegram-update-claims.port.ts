/**
 * Stackra file contract:
 * Purpose: the `TelegramUpdateClaims` port: takes each Telegram update id once, so a delivery Telegram retries (after
 *          a timeout or an error) is acted on once.
 * Boundary: an abstract class that is its own token. `claim` is an insert that fails on a repeat; ids older than the
 *           retention can be purged (Telegram retries for at most a day).
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#getting-updates
 */
import { Port } from "@stackra/contracts";

/**
 * Takes update ids once.
 *
 * @example
 * if (!(await claims.claim(update.updateId, now))) return { duplicate: true };
 */
export abstract class TelegramUpdateClaims extends Port {
  /**
   * Takes `updateId` at `now`.
   *
   * @returns true the first time, false for a repeat.
   */
  abstract claim(updateId: number, now: Date): Promise<boolean>;

  /** Forgets ids claimed before `before`; returns how many. */
  abstract purge(before: Date): Promise<number>;
}
