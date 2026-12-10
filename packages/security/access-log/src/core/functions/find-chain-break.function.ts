/**
 * Stackra file contract:
 * Purpose: `findChainBreak`, the verification of a run of chain links: the first link whose hash does not match its
 *          content, or that does not follow the link before it.
 * Boundary: a pure function over Web Crypto. The first link given is the anchor: its `previousHash` is trusted, so a
 *           chain whose oldest links the retention job purged still verifies from its oldest kept link. The links are
 *           read in the order given, which is sequence order from a store. A keyed link verifies only with its key
 *           from `keys`, and a plain link after a keyed one is broken (STA-3977 F1).
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3: a broken chain fails verification; consequences: an audit gap is
 *                     detectable; amendment of 2026-12-09: keyed chains); STA-3977.
 */
import type { AccessLink } from "#contracts/types/access-link.type";
import { firstBrokenLink } from "#core/functions/first-broken-link.function";
import { hashAccessLink } from "#core/functions/hash-access-link.function";
import type { ChainKey } from "#core/types/chain-key.type";

/** What `hashOf` answers for a link signed with a key this process does not hold: never a valid digest. */
const UNKNOWN_KEY = "unknown-key";

/** True when `link` names the chain key that signed it. */
function isKeyed(link: { readonly keyId?: string | null }): boolean {
  return typeof link.keyId === "string" && link.keyId !== "";
}

/**
 * Checks `links`, oldest first.
 *
 * @param links - consecutive links of one chain.
 * @param keys - the chain keys by id (`ChainKeyRing.byId`), for keyed links; a keyed link whose key is missing is
 *   broken. Empty by default, which verifies plain links only.
 * @returns the sequence of the first broken link, or undefined when the run holds.
 * @example
 * const broken = await findChainBreak(await entries.find({}, { orderBy: { sequence: "asc" } }));
 */
export function findChainBreak(
  links: readonly AccessLink[],
  keys: ReadonlyMap<string, ChainKey> = new Map(),
): Promise<number | undefined> {
  return firstBrokenLink(links, async (link) => {
    if (!isKeyed(link)) return hashAccessLink(link, link.sequence, link.previousHash);
    const key = keys.get(link.keyId as string);
    // a key this process does not hold cannot vouch for the link, so it never matches
    return key === undefined
      ? UNKNOWN_KEY
      : hashAccessLink(link, link.sequence, link.previousHash, key);
  });
}
