/**
 * Stackra file contract:
 * Purpose: `chainKeyOf(secret)`, the `ChainKey` of one audit chain key secret (`STACKRA_AUDIT_CHAIN_KEY`, runway's
 *          `hmac-key` format), or undefined for an empty secret (dev and test, where the chains stay plain SHA-256).
 * Boundary: Web Crypto only, so it runs in Node, a browser and a worker. The secret's UTF-8 bytes are the key (the
 *           vault holds 32 random bytes as base64url, 43 characters); a secret shorter than 32 characters is refused,
 *           because a short HMAC key is guessable offline from one row. The id is `k` plus the first 16 hex characters
 *           of SHA-256 over a domain tag and the secret, so it never equals any other hash of the same secret. The
 *           imported key is not extractable, and nothing here logs or keeps the secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3, amendment of 2026-12-09: keyed chains); ADR 0173; STA-3977.
 */
import type { ChainKey } from "#core/types/chain-key.type";

/** The domain tag the key id is hashed under. */
const KEY_ID_TAG = "stackra.audit-chain-key-id\u0000";

/** The shortest secret accepted, in characters. */
const MINIMUM_LENGTH = 32;

/** 64 lowercase hex characters of `bytes`. */
function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The chain key of `secret`, or undefined when `secret` is empty.
 *
 * @param secret - the vault secret, as the config holds it.
 * @throws RangeError when `secret` is set but shorter than 32 characters.
 * @example
 * const key = await chainKeyOf(config.chainKey); // { id: "k3f…", key: CryptoKey } or undefined
 */
export async function chainKeyOf(secret: string): Promise<ChainKey | undefined> {
  const value = secret.trim();
  if (value === "") return undefined;
  if (value.length < MINIMUM_LENGTH)
    throw new RangeError(
      `An audit chain key needs at least ${MINIMUM_LENGTH} characters; runway's hmac-key format makes 43`,
    );
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${KEY_ID_TAG}${value}`),
  );
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    bytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return Object.freeze({ id: `k${hex(digest).slice(0, 16)}`, key });
}
