/**
 * Stackra file contract:
 * Purpose: `contentKeyOf`, an item's key in a map or a cursor: `<kind>:<id>`.
 * Boundary: a pure function; the kind holds no colon (snake_case), so the key is unambiguous.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ContentRef } from "#contracts/types/content-ref.type";

/**
 * The key of `target`.
 *
 * @example
 * contentKeyOf({ kind: "photo", id: "pho_1" }); // "photo:pho_1"
 */
export function contentKeyOf(target: ContentRef): string {
  return `${target.kind}:${target.id}`;
}
