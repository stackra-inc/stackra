/**
 * Stackra file contract:
 * Purpose: `ed25519PublicKeyOf(pkcs8)`, the public half of an Ed25519 private key (STA-4008): the raw 32-byte public
 *          key as base64url, the form a producer's `events.keys[].publicKey` lists and `ContractInboxVerifierDriver` of
 *          `@stackra/outbox` imports. The vault stage uses it when it makes a key pair, and when the vault holds the
 *          private key without its `<NAME>_PUBLIC_KEY` beside it (made by an older run, or by hand).
 * Boundary: pure Web Crypto (Node 24, a Worker), no dependency. The private key is imported extractable only inside
 *           this call, so its JWK `x` member (the public key) can be read; nothing else leaves it, and the private key
 *           is never logged, returned or put in an error.
 * Runtime: isomorphic
 * Governing contract: ADR 0511 (decision 16: the events signing key); ADR 0525 (amendment of 2026-12-09: key pairs);
 *                     RFC 8410 (PKCS#8 Ed25519 keys); RFC 8037 (the OKP JWK `x`); STA-4008.
 */

/** `text` (base64url or base64) as bytes, or undefined when it is not base64. */
function bytesOf(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(text)) return undefined;
  try {
    return Uint8Array.from(
      atob(text.replaceAll("-", "+").replaceAll("_", "/")),
      (char) => char.codePointAt(0) ?? 0,
    );
  } catch {
    return undefined;
  }
}

/**
 * The public key of `pkcs8`, base64url without padding.
 *
 * @param pkcs8 - an Ed25519 private key, PKCS#8 DER, as base64url (or bytes).
 * @throws Error when it is not an Ed25519 PKCS#8 key (the message never carries the key).
 * @example
 * await ed25519PublicKeyOf(privateKey); // "mpHBwA141Dr2blA0dekS4T1zp5H6A2iSA9dp1F6G34c"
 */
export async function ed25519PublicKeyOf(pkcs8: string | Uint8Array<ArrayBuffer>): Promise<string> {
  const bytes = typeof pkcs8 === "string" ? bytesOf(pkcs8.trim()) : pkcs8;
  if (bytes === undefined) throw new Error("not a base64url PKCS#8 Ed25519 key");
  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey("pkcs8", bytes, "Ed25519", true, ["sign"]);
  } catch {
    throw new Error("not a PKCS#8 Ed25519 key");
  }
  const { x } = await crypto.subtle.exportKey("jwk", key);
  if (x === undefined) throw new Error("Web Crypto derived no Ed25519 public key");
  return x;
}
