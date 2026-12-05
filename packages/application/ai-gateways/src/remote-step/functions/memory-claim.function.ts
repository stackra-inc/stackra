/**
 * Stackra file contract:
 * Purpose: `memoryClaim(now, cap)`, an in-process single-use claim with the shape of `@stackra/app`'s
 *          `EdgeNonceStore.claim`: a nonce is claimed once until its time to live passes. Entries are kept in claim
 *          order, so expired ones are dropped from the front without a full scan, and past `cap` the oldest go first.
 * Boundary: one process only; the remote step gateway's default for its answers. A multi-instance host passes its
 *           shared nonce store instead. With mixed lifetimes an entry may outlive its expiry until the ones before it
 *           expire, which only makes a claim stricter.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29); ADR 0437 (decision 4: the nonce store).
 */

/**
 * An in-process claim.
 *
 * @example
 * const claim = memoryClaim(Date.now);
 * await claim("n1", 600); // true, then false until it expires
 */
export function memoryClaim(
  now: () => number,
  cap = 100_000,
): (nonce: string, ttlSeconds: number) => Promise<boolean> {
  const claimed = new Map<string, number>();
  return async (nonce, ttlSeconds) => {
    const at = now();
    for (const [key, until] of claimed) {
      if (until > at) break;
      claimed.delete(key);
    }
    if (claimed.has(nonce)) return false;
    claimed.set(nonce, at + ttlSeconds * 1000);
    while (claimed.size > cap) claimed.delete(claimed.keys().next().value as string);
    return true;
  };
}
