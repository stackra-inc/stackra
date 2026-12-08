/**
 * Stackra file contract:
 * Purpose: `MemoryDeviceChallengesDriver`, the in-process `DeviceChallenges`: challenge hashes with their expiry in a
 *          map, spent once.
 * Boundary: one process only; a deployment with several instances binds a shared driver. `consume` never awaits
 *           between the read and the delete, so it is atomic. Lapsed challenges are dropped on each `issue`.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */
import { Driver } from "@stackra/container";

import { DeviceChallenges } from "#contracts/ports/device-challenges.port";

/**
 * Device challenges in memory.
 *
 * @example
 * const challenges = new MemoryDeviceChallengesDriver();
 * await challenges.issue(hash, expiresAt);
 */
export class MemoryDeviceChallengesDriver extends Driver(DeviceChallenges) {
  /** Challenge hash to its expiry, epoch milliseconds. */
  private readonly challenges = new Map<string, number>();

  /** Keeps `hash` until `expiresAt`, after dropping the lapsed ones. */
  async issue(hash: string, expiresAt: Date): Promise<void> {
    const now = Date.now();
    for (const [kept, until] of this.challenges) if (until <= now) this.challenges.delete(kept);
    this.challenges.set(hash, expiresAt.getTime());
  }

  /** Spends `hash` once when it has not lapsed at `at`. */
  async consume(hash: string, at: Date): Promise<boolean> {
    const until = this.challenges.get(hash);
    this.challenges.delete(hash);
    return until !== undefined && until > at.getTime();
  }
}
