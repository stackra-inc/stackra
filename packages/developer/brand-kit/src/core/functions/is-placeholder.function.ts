/**
 * Stackra file contract:
 * Purpose: `isPlaceholder(path, bytes)`, whether one source file is a Stackra mark (its normalised hash is in
 *          `PLACEHOLDER_HASHES`).
 * Boundary: pure apart from hashing.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D4 and D6).
 */
import { PLACEHOLDER_HASHES } from "#core/constants/placeholder-hashes.constant";
import { placeholderHash } from "#core/functions/placeholder-hash.function";

/**
 * True when `bytes` is an approved Stackra mark, whatever the file is called.
 *
 * @example
 * isPlaceholder("assets/brand/mark.svg", readFileSync("assets/brand/mark.svg")); // true in a fresh app
 */
export function isPlaceholder(path: string, bytes: Uint8Array): boolean {
  return Object.hasOwn(PLACEHOLDER_HASHES, placeholderHash(path, bytes));
}
