/**
 * Stackra file contract:
 * Purpose: `ecdsaSignatureToRaw`: an ECDSA signature in DER (`SEQUENCE { r INTEGER, s INTEGER }`, as certificates and
 *          App Attest hold it) in the fixed-width `r || s` form Web Crypto verifies.
 * Boundary: pure; throws when the signature is not that shape or a number is wider than the curve.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

import { derNodeChildren } from "#core/functions/der-node-children.function";
import { readDer } from "#core/functions/read-der.function";

const sequence = 0x30;
const integer = 0x02;

/** `r || s`, each left-padded to `size` octets (32 for P-256, 48 for P-384). */
export function ecdsaSignatureToRaw(der: Uint8Array, size: number): Uint8Array {
  const node = readDer(der);
  if (node.tag !== sequence || node.raw.length !== der.length) {
    throw new Error("signature_shape");
  }
  const parts = derNodeChildren(node);
  if (parts.length !== 2) {
    throw new Error("signature_shape");
  }
  const raw = new Uint8Array(size * 2);
  parts.forEach((part, index) => {
    if (part.tag !== integer) {
      throw new Error("signature_shape");
    }
    // A DER INTEGER carries a leading zero when its top bit is set; the raw form has none.
    let digits = part.content;
    while (digits.length > 0 && digits[0] === 0) {
      digits = digits.subarray(1);
    }
    if (digits.length > size) {
      throw new Error("signature_shape");
    }
    raw.set(digits, index * size + (size - digits.length));
  });
  return raw;
}
