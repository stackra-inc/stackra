/**
 * Stackra file contract:
 * Purpose: the `memory` driver of the `SuppressionList` port: keeps suppressed addresses in the process, for dev and
 *          tests, keyed by `suppressionKey` (the address hash), with the reason and the time.
 * Boundary: one map per instance, lost with the process; one owner (no tenant split), so every entry reads as the
 *           caller's own (`platform: false`). It never holds an address. The time is the bound `Clock`'s, else the
 *           system's. `addKey` stores under the given key as it is, after `assertSuppressionKey`, so an entry added by
 *           key and one added by address are the same entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 2: memory driver first); ADR 0305 (rule 8); ADR 0134; STA-3543; STA-3554 (`addKey`).
 */
import { Driver } from "@stackra/container";
import type { Clock } from "@stackra/contracts";

import type { NotificationChannel } from "#contracts/enums/notification-channel.enum";
import { SuppressionList } from "#contracts/ports/suppression-list.port";
import type { Suppression } from "#contracts/types/suppression.type";
import type { SuppressionReason } from "#contracts/types/suppression-reason.type";
import { assertSuppressionKey } from "#core/functions/assert-suppression-key.function";
import { suppressionKey } from "#core/functions/suppression-key.function";

/**
 * Suppressions in memory.
 *
 * @example
 * const suppressions = new MemorySuppressionListDriver();
 * await suppressions.add(NotificationChannel.Mail, "ada@example.com", "complained");
 */
export class MemorySuppressionListDriver extends Driver(SuppressionList) {
  /** Entries by stored key. */
  private readonly entries = new Map<string, Suppression>();

  /** The clock that stamps an entry; the system time when absent. */
  private readonly clock: Clock | undefined;

  /**
   * @param clock - the clock that stamps an entry; the system time when absent.
   */
  constructor(clock?: Clock) {
    super();
    this.clock = clock;
  }

  /** Implements `SuppressionList.add`, documented there. */
  async add(
    channel: NotificationChannel,
    address: string,
    reason: SuppressionReason,
  ): Promise<void> {
    this.store(channel, await suppressionKey(channel, address), reason);
  }

  /** Implements `SuppressionList.addKey`, documented there. */
  async addKey(
    channel: NotificationChannel,
    key: string,
    reason: SuppressionReason,
  ): Promise<void> {
    this.store(channel, assertSuppressionKey(key), reason);
  }

  /** Implements `SuppressionList.find`, documented there. */
  async find(channel: NotificationChannel, address: string): Promise<Suppression | null> {
    return this.entries.get(await suppressionKey(channel, address)) ?? null;
  }

  /** Implements `SuppressionList.remove`, documented there. */
  async remove(channel: NotificationChannel, address: string): Promise<boolean> {
    return this.entries.delete(await suppressionKey(channel, address));
  }

  /** Keeps one entry under `key`, stamped with the clock's time; a repeat replaces the reason and the time. */
  private store(channel: NotificationChannel, key: string, reason: SuppressionReason): void {
    const at = (this.clock?.now() ?? new Date()).toISOString();
    this.entries.set(key, { channel, reason, at, platform: false });
  }
}
