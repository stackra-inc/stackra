/**
 * Stackra file contract:
 * Purpose: `MemoryTelegramUpdateClaimsDriver`, an in-memory `TelegramUpdateClaims` for tests, development and
 *          one-process hosts: the ids taken, with when.
 * Boundary: the memory driver (ADR 0266); name `memory`. A host with more than one process binds a durable driver,
 *           or two processes could each take one retried update.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 2); STA-3700.
 */
import { Driver } from "@stackra/container";

import { TelegramUpdateClaims } from "#contracts/ports/telegram-update-claims.port";

/**
 * Update ids in a Map.
 *
 * @example
 * const claims = new MemoryTelegramUpdateClaimsDriver();
 * await claims.claim(7, now); // true, then false
 */
export class MemoryTelegramUpdateClaimsDriver extends Driver(TelegramUpdateClaims) {
  /** When each id was taken. */
  private readonly taken = new Map<number, Date>();

  /** Takes an id once. */
  async claim(updateId: number, now: Date): Promise<boolean> {
    if (this.taken.has(updateId)) return false;
    this.taken.set(updateId, now);
    return true;
  }

  /** Forgets ids taken before `before`. */
  async purge(before: Date): Promise<number> {
    let removed = 0;
    for (const [updateId, at] of this.taken)
      if (at.getTime() < before.getTime()) {
        this.taken.delete(updateId);
        removed += 1;
      }
    return removed;
  }
}
