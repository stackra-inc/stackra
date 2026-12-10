/**
 * Stackra file contract:
 * Purpose: `findAuditChainBreak`, the verification of a run of audit chain links: the first link whose hash does not
 *          match its content, or that does not follow the link before it.
 * Boundary: a pure function over Web Crypto, the audit twin of `findChainBreak`. The first link given is the anchor:
 *           its `previousHash` is trusted, so a run read from the middle of a chain still verifies. Links are read in
 *           the order given, which is sequence order from a store. A keyed link verifies only with its key from
 *           `keys`, and a plain link after a keyed one is broken (STA-3977 F1).
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3: a broken chain fails verification; keyed links, STA-3977); ADR 0465
 *                     (decision 4).
 */
import type { AuditLink } from "#contracts/types/audit-link.type";
import { firstBrokenLink } from "#core/functions/first-broken-link.function";
import { hashAuditLink } from "#core/functions/hash-audit-link.function";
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
 * const broken = await findAuditChainBreak(await entries.find({}, { orderBy: { sequence: "asc" } }));
 */
export function findAuditChainBreak(
  links: readonly AuditLink[],
  keys: ReadonlyMap<string, ChainKey> = new Map(),
): Promise<number | undefined> {
  return firstBrokenLink(links, async (link) => {
    if (!isKeyed(link)) return hashAuditLink(link, link.sequence, link.previousHash);
    const key = keys.get(link.keyId as string);
    // a key this process does not hold cannot vouch for the link, so it never matches
    return key === undefined
      ? UNKNOWN_KEY
      : hashAuditLink(link, link.sequence, link.previousHash, key);
  });
}
