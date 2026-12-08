/**
 * Stackra file contract:
 * Purpose: `readDer`: reads one DER element at an offset, and `readDer` over a constructed element's content reads its
 *          children; enough of ASN.1 for X.509 certificates and Apple's attestation extension.
 * Boundary: pure; single-octet tags and definite lengths only (DER has nothing else in these certificates). Throws on
 *           anything malformed or running past the end, so a hostile input fails the check, never the Worker.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import type { DerNode } from "#core/types/der-node.type";

/** The element starting at `offset` in `bytes`; throws when it is not well-formed DER. */
export function readDer(bytes: Uint8Array, offset = 0): DerNode {
  if (offset + 2 > bytes.length) {
    throw new Error("der_truncated");
  }
  const tag = bytes[offset] ?? 0;
  // A tag number of 31 or more takes further octets; no element these checks read has one.
  if ((tag & 0x1f) === 0x1f) {
    throw new Error("der_long_tag");
  }
  let length = bytes[offset + 1] ?? 0;
  let headerLength = 2;
  if (length & 0x80) {
    const octets = length & 0x7f;
    // Zero octets is the indefinite form (BER, not DER); more than four would be a 4 GB element.
    if (octets === 0 || octets > 4) {
      throw new Error("der_bad_length");
    }
    length = 0;
    for (let index = 0; index < octets; index += 1) {
      const octet = bytes[offset + 2 + index];
      if (octet === undefined) {
        throw new Error("der_truncated");
      }
      length = length * 256 + octet;
    }
    headerLength += octets;
  }
  const end = offset + headerLength + length;
  if (end > bytes.length) {
    throw new Error("der_truncated");
  }
  return {
    tag,
    content: bytes.subarray(offset + headerLength, end),
    raw: bytes.subarray(offset, end),
  };
}
