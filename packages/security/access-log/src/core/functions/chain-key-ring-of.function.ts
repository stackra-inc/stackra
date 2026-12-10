/**
 * Stackra file contract:
 * Purpose: `chainKeyRingOf(current, previous)`, the `ChainKeyRing` of the configured audit chain keys: the current key
 *          (`STACKRA_AUDIT_CHAIN_KEY`) and the comma-separated previous keys (`STACKRA_AUDIT_CHAIN_KEY_PREVIOUS`), which
 *          verify links signed before a rotation and never sign a new one.
 * Boundary: Web Crypto only. Empty entries are skipped, so an unset previous list is the empty list. A rotation is: set
 *           the new key as current and append the old one to the previous list; links keep their own key id, so both
 *           verify. Removing a previous key makes the links it signed fail verification, which is the point.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3, amendment of 2026-12-09); ADR 0173; STA-3977.
 */
import { chainKeyOf } from "#core/functions/chain-key-of.function";
import type { ChainKey } from "#core/types/chain-key.type";
import type { ChainKeyRing } from "#core/types/chain-key-ring.type";

/**
 * The ring of `current` and `previous`.
 *
 * @param current - the current key secret; empty for none.
 * @param previous - the previous key secrets, comma-separated; empty for none.
 * @throws RangeError when a set key is shorter than 32 characters.
 * @example
 * const ring = await chainKeyRingOf(config.chainKey, config.previousChainKeys);
 */
export async function chainKeyRingOf(current: string, previous = ""): Promise<ChainKeyRing> {
  const signing = await chainKeyOf(current);
  const older = await Promise.all(previous.split(",").map((secret) => chainKeyOf(secret)));
  const byId = new Map<string, ChainKey>();
  for (const key of [signing, ...older]) if (key !== undefined) byId.set(key.id, key);
  return Object.freeze({ current: signing, byId });
}
