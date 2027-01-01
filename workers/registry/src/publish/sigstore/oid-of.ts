/**
 * Stackra file contract:
 * Purpose: `oidOf`: the dotted text of a DER OBJECT IDENTIFIER element (STA-3976 F2).
 * Boundary: pure; throws `DerError` when the element is not an OBJECT IDENTIFIER.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); ITU-T X.690.
 */
import type { DerNode } from "#src/interfaces/der-node.interface";
import { DerError } from "#src/publish/sigstore/der-error";
import { valueOf } from "#src/publish/sigstore/value-of";

/**
 * The dotted text of an OBJECT IDENTIFIER element.
 *
 * @example
 * oidOf(der, node); // "1.2.840.10045.4.3.3"
 */
export function oidOf(bytes: Uint8Array, node: DerNode): string {
  if (node.tag !== 0x06) throw new DerError("expected an OBJECT IDENTIFIER");
  const value = valueOf(bytes, node);
  const parts: number[] = [];
  let current = 0;
  for (const byte of value) {
    current = current * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      if (parts.length === 0) {
        // The first sub-identifier packs the first two arcs: 40 * first + second, with the first at most 2.
        const arc = Math.min(2, Math.floor(current / 40));
        parts.push(arc, current - arc * 40);
      } else parts.push(current);
      current = 0;
    }
  }
  return parts.join(".");
}
