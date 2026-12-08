/**
 * Stackra file contract:
 * Purpose: `decodeObjectIdentifier`: the dotted form of a DER OBJECT IDENTIFIER's content, for example
 *          "1.2.840.10045.4.3.2".
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** The dotted identifier of an OBJECT IDENTIFIER's content octets. */
export function decodeObjectIdentifier(content: Uint8Array): string {
  const parts: number[] = [];
  let value = 0;
  for (const octet of content) {
    value = value * 128 + (octet & 0x7f);
    if ((octet & 0x80) === 0) {
      if (parts.length === 0) {
        // The first octets carry the first two arcs together.
        const first = value < 80 ? Math.floor(value / 40) : 2;
        parts.push(first, value - first * 40);
      } else {
        parts.push(value);
      }
      value = 0;
    }
  }
  return parts.join(".");
}
