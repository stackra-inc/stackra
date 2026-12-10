/**
 * Stackra file contract:
 * Purpose: `chainDigest(parts, key)`, the one digest of an access or audit chain link: SHA-256 of the parts' canonical
 *          JSON for an unkeyed link (byte for byte the hash every stored chain was built with), or HMAC-SHA-256 under
 *          `key` with the key id added as the last part for a keyed one (STA-3977 F1).
 * Boundary: internal to the package; `hashAccessLink` and `hashAuditLink` call it, so building and verifying share it.
 *           The canonical form is `@stackra/support`'s `canonicalJson`. Binding the key id into the signed text means
 *           a link cannot be moved under another key's id. Someone who can write rows but does not hold the key can
 *           no longer recompute a valid chain after an edit, which a plain hash chain allows. Web Crypto only.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3, amendment of 2026-12-09); ADR 0416 (one canonical form); STA-3977.
 */
import { canonicalHash, canonicalJson } from "@stackra/support";

import type { ChainKey } from "#core/types/chain-key.type";

/**
 * The digest of a link whose content is `parts`.
 *
 * @param parts - the link's hashed parts, in their fixed order.
 * @param key - the chain key for a keyed link; absent for a plain SHA-256 link.
 * @returns 64 lowercase hex characters.
 * @example
 * await chainDigest([previousHash, sequence, record.callId], key);
 */
export async function chainDigest(parts: readonly unknown[], key?: ChainKey): Promise<string> {
  if (key === undefined) return canonicalHash(parts);
  const signature = await globalThis.crypto.subtle.sign(
    "HMAC",
    key.key,
    new TextEncoder().encode(canonicalJson([...parts, key.id])),
  );
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
