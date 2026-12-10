/**
 * Stackra file contract:
 * Purpose: `publicPointOfPkcs8`: the uncompressed public point (`04 ‖ X ‖ Y`, 65 bytes for P-256) that a PKCS#8 EC
 *          private key carries in its optional `publicKey` field (RFC 5915 section 3). It lets the signer publish its
 *          public key without ever importing the private key as extractable (STA-3976 F7).
 * Boundary: a minimal DER walk over the two fixed structures only (PrivateKeyInfo, then ECPrivateKey); it validates
 *           lengths and tags and answers null for anything it does not recognise, never throwing on bad input.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, as amended 2026-12-09); RFC 5208 (PKCS#8); RFC 5915 (ECPrivateKey).
 */
import type { Bytes } from "#src/interfaces/bytes.type";

/** One DER element: its tag, and where its value starts and ends in the buffer. */
interface Element {
  readonly tag: number;
  readonly start: number;
  readonly end: number;
}

/** The DER element at `at`, or null when the header or its length does not fit inside `limit`. */
function elementAt(der: Bytes, at: number, limit: number): Element | null {
  if (at + 2 > limit) return null;
  const tag = der[at] ?? -1;
  const first = der[at + 1] ?? 0;
  let length = first;
  let header = 2;
  if (first & 0x80) {
    // Long form: the low bits say how many length bytes follow (at most 4 here, far above any key's size).
    const count = first & 0x7f;
    if (count === 0 || count > 4 || at + 2 + count > limit) return null;
    length = 0;
    for (let index = 0; index < count; index += 1)
      length = length * 256 + (der[at + 2 + index] ?? 0);
    header = 2 + count;
  }
  const start = at + header;
  const end = start + length;
  return end > limit ? null : { tag, start, end };
}

/** The children of a constructed element, in order, or null when one does not parse. */
function childrenOf(der: Bytes, parent: Element): Element[] | null {
  const children: Element[] = [];
  for (let at = parent.start; at < parent.end;) {
    const child = elementAt(der, at, parent.end);
    if (child === null) return null;
    children.push(child);
    at = child.end;
  }
  return children;
}

/** DER tags used below. */
const SEQUENCE = 0x30;
const OCTET_STRING = 0x04;
const BIT_STRING = 0x03;
/** `[1]` constructed, context-specific: ECPrivateKey's `publicKey`. */
const PUBLIC_KEY_FIELD = 0xa1;

/**
 * The public point a PKCS#8 EC key carries, or null when it carries none (or is not a PKCS#8 EC key).
 *
 * @param der - the PKCS#8 PrivateKeyInfo DER bytes (a PEM body, decoded).
 * @example
 * const point = publicPointOfPkcs8(pemBody(pem)); // Uint8Array(65) [4, …]
 */
export function publicPointOfPkcs8(der: Bytes): Bytes | null {
  const root = elementAt(der, 0, der.length);
  if (root?.tag !== SEQUENCE) return null;
  // PrivateKeyInfo ::= SEQUENCE { version, privateKeyAlgorithm, privateKey OCTET STRING, … }
  const info = childrenOf(der, root);
  const wrapped = info?.[2];
  if (wrapped?.tag !== OCTET_STRING) return null;
  // ECPrivateKey ::= SEQUENCE { version, privateKey OCTET STRING, [0] parameters OPTIONAL, [1] publicKey OPTIONAL }
  const inner = elementAt(der, wrapped.start, wrapped.end);
  if (inner?.tag !== SEQUENCE) return null;
  const field = childrenOf(der, inner)?.find((child) => child.tag === PUBLIC_KEY_FIELD);
  if (field === undefined) return null;
  const bits = elementAt(der, field.start, field.end);
  // BIT STRING: one "unused bits" byte (0), then the point.
  if (bits?.tag !== BIT_STRING || der[bits.start] !== 0) return null;
  const point = der.slice(bits.start + 1, bits.end);
  return point[0] === 0x04 && point.length === 65 ? point : null;
}
