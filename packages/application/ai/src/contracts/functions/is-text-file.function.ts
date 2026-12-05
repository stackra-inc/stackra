/**
 * Stackra file contract:
 * Purpose: `isTextFile(bytes)`, whether a whole file is text: valid UTF-8 from start to end, with no control byte other
 *          than tab, line breaks, form feed and escape.
 * Boundary: pure; it reads every byte, so a file whose first 512 bytes look like text but whose tail is binary is
 *           refused (the head sniff alone cannot see it). Both attachment halves run it for text and CSV.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: a content check); STA-3331.
 */

/** True for a control byte text never holds. */
const isBinaryByte = (byte: number): boolean =>
  byte < 0x09 || (byte > 0x0d && byte < 0x20 && byte !== 0x1b);

/**
 * Whether the whole file is text.
 *
 * @param bytes - the file's bytes.
 * @returns true for UTF-8 text with no binary control bytes.
 * @example
 * isTextFile(new TextEncoder().encode("Order,Total\n")); // true
 */
export function isTextFile(bytes: Uint8Array): boolean {
  if (bytes.some(isBinaryByte)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}
