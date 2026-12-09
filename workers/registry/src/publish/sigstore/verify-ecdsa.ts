/**
 * Stackra file contract:
 * Purpose: `verifyEcdsa`: checks a DER-encoded ECDSA signature (the form X.509, DSSE and Rekor use) over some bytes
 *          with an SPKI public key, through Web Crypto (STA-3976 F2).
 * Boundary: Web Crypto only (no node:crypto: the Worker has no Node compatibility flag). Returns false for a signature
 *           that does not verify or does not parse; never throws for hostile input.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */
import type { Bytes } from "#src/interfaces/bytes.type";
import { childrenOf } from "#src/publish/sigstore/children-of";
import { readDer } from "#src/publish/sigstore/read-der";
import { valueOf } from "#src/publish/sigstore/value-of";

/** The byte length of one coordinate of each curve: what P1363 pads r and s to. */
const COORDINATE_BYTES = { "P-256": 32, "P-384": 48 } as const;

/** A copy of `bytes` backed by a plain ArrayBuffer, the form Web Crypto accepts. */
const plain = (bytes: Uint8Array): Bytes => new Uint8Array(bytes);

/**
 * A DER ECDSA signature (SEQUENCE of the INTEGERs r and s) as IEEE P1363 (r || s), what Web Crypto verifies; null
 * when it is not one.
 */
function derToP1363(signature: Uint8Array, size: number): Bytes | null {
  try {
    const sequence = readDer(signature, 0);
    if (sequence.tag !== 0x30 || sequence.end !== signature.length) return null;
    const integers = childrenOf(signature, sequence);
    if (integers.length !== 2 || integers.some((node) => node.tag !== 0x02)) return null;
    const out = new Uint8Array(size * 2);
    for (const [index, node] of integers.entries()) {
      let value = valueOf(signature, node);
      // A DER INTEGER carries a leading zero when its top bit is set; P1363 has none.
      while (value.length > 1 && value[0] === 0) value = value.subarray(1);
      if (value.length > size) return null;
      out.set(value, index * size + (size - value.length));
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Whether `signature` (DER ECDSA) is the key's signature of `data` with `hash`.
 *
 * @param spki - the public key, SubjectPublicKeyInfo DER.
 * @param curve - its named curve.
 * @param hash - the digest the signer used.
 * @example
 * await verifyEcdsa(issuer.spki, "P-384", "SHA-384", leaf.signature, leaf.tbs); // true
 */
export async function verifyEcdsa(
  spki: Uint8Array,
  curve: "P-256" | "P-384",
  hash: "SHA-256" | "SHA-384",
  signature: Uint8Array,
  data: Uint8Array,
): Promise<boolean> {
  const raw = derToP1363(signature, COORDINATE_BYTES[curve]);
  if (raw === null) return false;
  try {
    const key = await crypto.subtle.importKey(
      "spki",
      plain(spki),
      { name: "ECDSA", namedCurve: curve },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify({ name: "ECDSA", hash }, key, raw, plain(data));
  } catch {
    // A key that does not import (a wrong curve, a malformed point) verifies nothing.
    return false;
  }
}
