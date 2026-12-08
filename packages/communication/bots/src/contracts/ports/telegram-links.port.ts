/**
 * Stackra file contract:
 * Purpose: the `TelegramLinks` port: where link codes and members' Telegram links are kept.
 * Boundary: an abstract class that is its own token. `takeCode` reads and spends a code in one step (a conditional
 *           update), so two confirmations of one single-use code cannot both pass; `link` replaces the member's earlier
 *           link in the same step. The memory driver (`MemoryTelegramLinksDriver`) serves tests and one-process hosts;
 *           a database driver implements the same steps with one statement each.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (one-time code linking).
 */
import { Port } from "@stackra/contracts";

import type { TelegramLinkCode } from "#contracts/types/telegram-link-code.type";
import type { TelegramLink } from "#contracts/types/telegram-link.type";

/**
 * Keeps codes and links.
 *
 * @example
 * const code = await links.takeCode(hash, now, { singleUse: true });
 */
export abstract class TelegramLinks extends Port {
  /** Stores a new code. */
  abstract saveCode(code: TelegramLinkCode): Promise<void>;

  /**
   * Finds the code with `codeHash` that has not expired at `now` and, when `singleUse`, has not been used; marks it
   * used at `now` in the same step.
   *
   * @returns the code, or null when none matches.
   */
  abstract takeCode(
    codeHash: string,
    now: Date,
    options: { readonly singleUse: boolean },
  ): Promise<TelegramLinkCode | null>;

  /** The link of Telegram user `telegramUserId`, or null. */
  abstract findByTelegramUser(telegramUserId: string): Promise<TelegramLink | null>;

  /** The link of member `userId`, or null. */
  abstract findByUser(userId: string): Promise<TelegramLink | null>;

  /** Stores `link`, replacing member `link.userId`'s earlier link. */
  abstract link(link: TelegramLink): Promise<void>;

  /**
   * Removes member `userId`'s link.
   *
   * @returns the removed link, or null when there was none.
   */
  abstract unlink(userId: string): Promise<TelegramLink | null>;

  /** Removes codes that expired before `before`; returns how many. */
  abstract purgeCodes(before: Date): Promise<number>;
}
