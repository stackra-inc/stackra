/**
 * Stackra file contract:
 * Purpose: `memoryClaim(now)`, an in-process single-use claim with the shape of `@stackra/app`'s
 *          `EdgeNonceStore.claim`: a nonce is claimed once until its time to live passes; expired ones are pruned.
 * Boundary: one process only; the remote step gateway's default for its answers. A multi-instance host passes its
 *           shared nonce store instead.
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
): (nonce: string, ttlSeconds: number) => Promise<boolean> {
  const claimed = new Map<string, number>();
  return async (nonce, ttlSeconds) => {
    const at = now();
    for (const [key, until] of claimed) if (until <= at) claimed.delete(key);
    if (claimed.has(nonce)) return false;
    claimed.set(nonce, at + ttlSeconds * 1000);
    return true;
  };
}
