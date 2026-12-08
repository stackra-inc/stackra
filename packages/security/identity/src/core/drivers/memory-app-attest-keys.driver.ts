/**
 * Stackra file contract:
 * Purpose: `MemoryAppAttestKeysDriver`, the in-process `AppAttestKeys`: attested keys in a map, counters moved only
 *          upwards.
 * Boundary: one process only; a deployment with several instances binds a shared driver. `advance` never awaits
 *           between the read and the write, so it is atomic.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */
import { Driver } from "@stackra/container";

import { AppAttestKeys } from "#contracts/ports/app-attest-keys.port";
import type { AppAttestKey } from "#contracts/types/app-attest-key.type";

/**
 * App Attest keys in memory.
 *
 * @example
 * const keys = new MemoryAppAttestKeysDriver();
 */
export class MemoryAppAttestKeysDriver extends Driver(AppAttestKeys) {
  /** Key id to its key. */
  private readonly keys = new Map<string, AppAttestKey>();

  /** The key with `keyId`, or `undefined`. */
  async get(keyId: string): Promise<AppAttestKey | undefined> {
    return this.keys.get(keyId);
  }

  /** Stores the attested `key` under its key id, replacing any key already kept for that id. */
  async put(key: AppAttestKey): Promise<void> {
    this.keys.set(key.keyId, key);
  }

  /** Moves the counter upwards only. */
  async advance(keyId: string, counter: number, at: Date): Promise<boolean> {
    const key = this.keys.get(keyId);
    if (key === undefined || key.counter >= counter) return false;
    this.keys.set(keyId, { ...key, counter, lastUsedAt: at });
    return true;
  }
}
