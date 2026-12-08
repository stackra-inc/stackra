/**
 * Stackra file contract:
 * Purpose: `ContentRef`, the item a report is about: its kind (`post`, `comment`, `photo`, `profile`) and its public
 *          id.
 * Boundary: a type only. The kind is the host's word, snake_case; the pair is the item's identity in the queue.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */

/** A reportable item. */
export interface ContentRef {
  /** The item's kind, e.g. `photo`. */
  readonly kind: string;

  /** The item's public id. */
  readonly id: string;
}
