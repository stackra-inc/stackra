/**
 * Stackra file contract:
 * Purpose: `ChainKeyRing`, the audit chain keys one process holds (STA-3977 F1): the current key, which signs every new
 *          link, and every key by id, which the verifier checks old links with after a rotation.
 * Boundary: a type only; `chainKeyRingOf` builds it from `AccessLogConfig.chainKey` and `previousChainKeys`. An empty
 *           ring (no current key, no ids) is the dev and test shape: links stay plain SHA-256.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3, amendment of 2026-12-09); STA-3977.
 */
import type { ChainKey } from "#core/types/chain-key.type";

/** The keys of the audit chains. */
export interface ChainKeyRing {
  /** The key new links are signed with; undefined when no key is configured. */
  readonly current: ChainKey | undefined;

  /** The current key and every previous key, by id, for verification. */
  readonly byId: ReadonlyMap<string, ChainKey>;
}
