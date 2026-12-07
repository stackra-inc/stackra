/**
 * Stackra file contract:
 * Purpose: `assertSuppressionKey(key)`, the check every `SuppressionList` driver runs on a key it is given instead of
 *          an address (`addKey`): 64 lower-case hex characters, the form `suppressionKey` writes, so a key a relaying
 *          service computed differently (upper-case hex, Base64, the address itself) is refused, never stored as a
 *          key that no `find` could ever match.
 * Boundary: pure; throws a `TypeError` (a caller's programming error, not a refusal). The message never repeats the
 *           value, which could be an address passed by mistake (ADR 0134).
 * Runtime: isomorphic
 * Governing contract: ADR 0134; STA-3543 (the key form); STA-3554 (keys relayed from delivery callbacks).
 */

/** The form `suppressionKey` writes: a SHA-256 digest as lower-case hex. */
const SUPPRESSION_KEY = /^[0-9a-f]{64}$/;

/**
 * Returns `key` when it has `suppressionKey`'s form.
 *
 * @throws TypeError when `key` is not 64 lower-case hex characters.
 * @example
 * const key = assertSuppressionKey(report.recipientKey);
 */
export function assertSuppressionKey(key: string): string {
  if (!SUPPRESSION_KEY.test(key))
    throw new TypeError(
      "A suppression key is 64 lower-case hex characters, as suppressionKey(channel, address) writes it",
    );
  return key;
}
