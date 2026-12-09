/**
 * Stackra file contract:
 * Purpose: `readDer`: the DER element that starts at an offset: single-byte tags and definite lengths only, which is
 *          all X.509 and ECDSA signatures need (STA-3976 F2).
 * Boundary: pure; reads bytes only. Throws `DerError` on a length past the end (or past `limit`), an indefinite length or a
 *           high tag number, so a hostile certificate can never read outside its bytes.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); ITU-T X.690.
 */
import type { DerNode } from "#src/interfaces/der-node.interface";
import { DerError } from "#src/publish/sigstore/der-error";

/**
 * The DER element that starts at `at` and must end by `limit`.
 *
 * @example
 * readDer(der, 0); // { tag: 0x30, start: 0, valueStart: 4, end: der.length }
 */
export function readDer(bytes: Uint8Array, at: number, limit = bytes.length): DerNode {
  const tag = bytes[at];
  const first = bytes[at + 1];
  if (tag === undefined || first === undefined) throw new DerError("DER element past the end");
  if ((tag & 0x1f) === 0x1f) throw new DerError("DER high tag numbers are not supported");
  let length = first;
  let valueStart = at + 2;
  if (first & 0x80) {
    const count = first & 0x7f;
    // 0x80 is the indefinite length (BER only); more than 4 length bytes is never a sane certificate.
    if (count === 0 || count > 4) throw new DerError("DER length form is not supported");
    length = 0;
    for (let index = 0; index < count; index += 1) {
      const byte = bytes[valueStart + index];
      if (byte === undefined) throw new DerError("DER length past the end");
      length = length * 256 + byte;
    }
    valueStart += count;
  }
  const end = valueStart + length;
  if (end > limit) throw new DerError("DER value past the end");
  return { tag, start: at, valueStart, end };
}
