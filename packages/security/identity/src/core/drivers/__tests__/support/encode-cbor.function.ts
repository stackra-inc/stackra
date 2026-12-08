/**
 * Stackra file contract:
 * Purpose: `encodeCbor`, a small CBOR encoder for the tests' made-up App Attest objects: non-negative integers, byte
 *          strings, text strings, arrays and maps with text keys.
 * Boundary: test support only; never shipped.
 * Runtime: node
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** The initial byte and argument of one item. */
function head(major: number, value: number): number[] {
  if (value < 24) return [(major << 5) | value];
  if (value < 256) return [(major << 5) | 24, value];
  if (value < 65_536) return [(major << 5) | 25, value >> 8, value & 0xff];
  return [
    (major << 5) | 26,
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ];
}

/** The CBOR encoding of `value`. */
export function encodeCbor(value: unknown): Uint8Array {
  const out: number[] = [];
  const put = (item: unknown): void => {
    if (typeof item === "number") {
      out.push(...head(0, item));
    } else if (item instanceof Uint8Array) {
      out.push(...head(2, item.length), ...item);
    } else if (typeof item === "string") {
      const bytes = new TextEncoder().encode(item);
      out.push(...head(3, bytes.length), ...bytes);
    } else if (Array.isArray(item)) {
      out.push(...head(4, item.length));
      for (const entry of item) put(entry);
    } else if (typeof item === "object" && item !== null) {
      const entries = Object.entries(item);
      out.push(...head(5, entries.length));
      for (const [key, entry] of entries) {
        put(key);
        put(entry);
      }
    } else {
      throw new Error("encodeCbor: unsupported value");
    }
  };
  put(value);
  return Uint8Array.from(out);
}
