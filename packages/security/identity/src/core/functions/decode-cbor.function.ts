/**
 * Stackra file contract:
 * Purpose: `decodeCbor`: decodes one CBOR item (RFC 8949), as far as Apple's App Attest attestation and assertion
 *          objects use it: unsigned and negative integers, byte and text strings, arrays, maps, tags (read through)
 *          and the simple values false, true and null.
 * Boundary: pure; definite lengths only, a depth limit, and no trailing bytes, so a hostile input throws rather than
 *           runs long. Maps come back as `Map` (keys may be numbers), byte strings as `Uint8Array`.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** Nesting deeper than this is refused; Apple's objects are three levels deep. */
const maxDepth = 16;

/** Decodes the CBOR item that makes up all of `bytes`; throws when it is not one well-formed item. */
export function decodeCbor(bytes: Uint8Array): unknown {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;

  const need = (count: number) => {
    if (offset + count > bytes.length) {
      throw new Error("cbor_truncated");
    }
  };

  /** The argument after the initial byte: the value, a length or a count. */
  const argument = (info: number): number => {
    if (info < 24) {
      return info;
    }
    const size = info === 24 ? 1 : info === 25 ? 2 : info === 26 ? 4 : info === 27 ? 8 : 0;
    if (size === 0) {
      // 28 to 30 are reserved; 31 is an indefinite length, which these objects never use.
      throw new Error("cbor_unsupported");
    }
    need(size);
    let value: number;
    if (size === 1) value = view.getUint8(offset);
    else if (size === 2) value = view.getUint16(offset);
    else if (size === 4) value = view.getUint32(offset);
    else {
      const big = view.getBigUint64(offset);
      if (big > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error("cbor_unsupported");
      }
      value = Number(big);
    }
    offset += size;
    return value;
  };

  const item = (depth: number): unknown => {
    if (depth > maxDepth) {
      throw new Error("cbor_too_deep");
    }
    need(1);
    const initial = view.getUint8(offset);
    offset += 1;
    const major = initial >> 5;
    const info = initial & 0x1f;
    switch (major) {
      case 0: {
        return argument(info);
      }
      case 1: {
        return -1 - argument(info);
      }
      case 2:
      case 3: {
        const length = argument(info);
        need(length);
        const content = bytes.slice(offset, offset + length);
        offset += length;
        return major === 2
          ? content
          : new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(content);
      }
      case 4: {
        const count = argument(info);
        const list: unknown[] = [];
        for (let index = 0; index < count; index += 1) list.push(item(depth + 1));
        return list;
      }
      case 5: {
        const count = argument(info);
        const map = new Map<unknown, unknown>();
        for (let index = 0; index < count; index += 1) {
          const key = item(depth + 1);
          map.set(key, item(depth + 1));
        }
        return map;
      }
      case 6: {
        argument(info);
        return item(depth + 1);
      }
      default: {
        if (info === 20) return false;
        if (info === 21) return true;
        if (info === 22) return null;
        throw new Error("cbor_unsupported");
      }
    }
  };

  const value = item(0);
  if (offset !== bytes.length) {
    throw new Error("cbor_trailing_bytes");
  }
  return value;
}
