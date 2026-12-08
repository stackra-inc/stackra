/**
 * Stackra file contract:
 * Purpose: `MemoryTelegramLinksDriver`, an in-memory `TelegramLinks` for tests, development and one-process hosts:
 *          codes by hash, links by member.
 * Boundary: the memory driver every port ships before its durable one (ADR 0266); its name is the file prefix
 *           (`memory`). JavaScript runs one step at a time, so `takeCode` reads and spends a code with no other call
 *           between, as a database driver's single conditional update does. Nothing survives a restart.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 2); STA-3700.
 */
import { Driver } from "@stackra/container";

import { TelegramLinks } from "#contracts/ports/telegram-links.port";
import type { TelegramLinkCode } from "#contracts/types/telegram-link-code.type";
import type { TelegramLink } from "#contracts/types/telegram-link.type";

/**
 * Codes and links in Maps.
 *
 * @example
 * const service = new TelegramLinkService(new MemoryTelegramLinksDriver(), config);
 */
export class MemoryTelegramLinksDriver extends Driver(TelegramLinks) {
  /** Codes by their hash. */
  private readonly codes = new Map<string, TelegramLinkCode>();

  /** Links by member user id. */
  private readonly links = new Map<string, TelegramLink>();

  /** Stores a new code. */
  async saveCode(code: TelegramLinkCode): Promise<void> {
    this.codes.set(code.codeHash, code);
  }

  /** Reads and spends a live code in one step. */
  async takeCode(
    codeHash: string,
    now: Date,
    options: { readonly singleUse: boolean },
  ): Promise<TelegramLinkCode | null> {
    const code = this.codes.get(codeHash);
    if (code === undefined || code.expiresAt.getTime() <= now.getTime()) return null;
    if (options.singleUse && code.usedAt !== undefined) return null;
    this.codes.set(codeHash, { ...code, usedAt: code.usedAt ?? now });
    return code;
  }

  /** The link of a Telegram user. */
  async findByTelegramUser(telegramUserId: string): Promise<TelegramLink | null> {
    for (const link of this.links.values()) if (link.telegramUserId === telegramUserId) return link;
    return null;
  }

  /** The link of a member. */
  async findByUser(userId: string): Promise<TelegramLink | null> {
    return this.links.get(userId) ?? null;
  }

  /** Stores a link, replacing the member's earlier one. */
  async link(link: TelegramLink): Promise<void> {
    this.links.set(link.userId, link);
  }

  /** Removes a member's link. */
  async unlink(userId: string): Promise<TelegramLink | null> {
    const link = this.links.get(userId) ?? null;
    this.links.delete(userId);
    return link;
  }

  /** Removes expired codes. */
  async purgeCodes(before: Date): Promise<number> {
    let removed = 0;
    for (const [hash, code] of this.codes)
      if (code.expiresAt.getTime() < before.getTime()) {
        this.codes.delete(hash);
        removed += 1;
      }
    return removed;
  }
}
