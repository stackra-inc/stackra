/**
 * Stackra file contract:
 * Purpose: `placeholderHash(path, bytes)`, the hash `PLACEHOLDER_HASHES` is keyed by: SVG text normalised (CRLF to LF,
 *          trailing spaces and tabs on each line removed, final newlines removed) so line-ending settings and editors
 *          cannot hide a placeholder; any other file (PNG) hashed as it is.
 * Boundary: pure apart from node:crypto (through `sha256Hex`).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D4).
 */
import { sha256Hex } from "#core/functions/sha256-hex.function";

/**
 * The normalised SHA-256 of one source file.
 *
 * @example
 * placeholderHash("mark.svg", bytes) in PLACEHOLDER_HASHES; // a Stackra mark?
 */
export function placeholderHash(path: string, bytes: Uint8Array): string {
  if (!path.toLowerCase().endsWith(".svg")) return sha256Hex(bytes);
  const text = new TextDecoder()
    .decode(bytes)
    .replaceAll("\r\n", "\n")
    .replaceAll(/[ \t]+$/gm, "")
    .replace(/\n+$/, "");
  return sha256Hex(text);
}
