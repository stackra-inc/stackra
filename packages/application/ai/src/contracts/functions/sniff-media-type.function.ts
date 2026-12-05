/**
 * Stackra file contract:
 * Purpose: `sniffMediaType(head)`, what a file's first bytes say it is: PNG, JPEG, GIF, WebP, PDF, a zip container
 *          (the Open XML office formats) or plain UTF-8 text; nothing for anything else.
 * Boundary: pure; it reads only the bytes given (the first 512 are enough) and never trusts the name or the declared
 *           type. Text is bytes that decode as UTF-8 with no NUL and no control byte other than tab, line breaks,
 *           form feed and escape. A multi-byte character cut at the end of the head is the head's edge, not bad text.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: a content check beside type and size); STA-3331.
 */

/** Each binary format's leading bytes (`-1` matches any byte), and its media type. */
const SIGNATURES: readonly (readonly [readonly number[], string])[] = Object.freeze([
  [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "image/png"],
  [[0xff, 0xd8, 0xff], "image/jpeg"],
  [[0x47, 0x49, 0x46, 0x38], "image/gif"],
  [[0x52, 0x49, 0x46, 0x46, -1, -1, -1, -1, 0x57, 0x45, 0x42, 0x50], "image/webp"],
  [[0x25, 0x50, 0x44, 0x46, 0x2d], "application/pdf"],
  [[0x50, 0x4b, 0x03, 0x04], "application/zip"],
]);

/** True when `head` starts with `signature`. */
const startsWith = (head: Uint8Array, signature: readonly number[]): boolean =>
  head.length >= signature.length &&
  signature.every((byte, at) => byte === -1 || head[at] === byte);

/** True for a control byte text never holds (everything below space but tab, line breaks, form feed and escape). */
const isBinaryByte = (byte: number): boolean =>
  byte < 0x09 || (byte > 0x0d && byte < 0x20 && byte !== 0x1b);

/** The longest UTF-8 sequence, cut at most this many bytes from the end of a head. */
const CUT = 3;

/** True when `head` reads as UTF-8 text with no binary control bytes. */
const isText = (head: Uint8Array): boolean => {
  if (head.some(isBinaryByte)) return false;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  // The whole head first; failing that, the head less up to three bytes, in case a character was cut at its edge.
  for (let cut = 0; cut <= Math.min(CUT, head.length - 1); cut += 1) {
    try {
      decoder.decode(head.subarray(0, head.length - cut));
      return cut === 0 || head.length >= 16;
    } catch {
      // try the head one byte shorter
    }
  }
  return false;
};

/**
 * The media type the bytes show.
 *
 * @param head - the file's first bytes.
 * @returns the sniffed media type, or `undefined` when the bytes match nothing accepted.
 * @example
 * sniffMediaType(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])); // "application/pdf"
 */
export function sniffMediaType(head: Uint8Array): string | undefined {
  for (const [signature, type] of SIGNATURES) if (startsWith(head, signature)) return type;
  return head.length > 0 && isText(head) ? "text/plain" : undefined;
}
