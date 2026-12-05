/**
 * Stackra file contract:
 * Purpose: `ItemIdentity`, how a collection or chart item names itself: `id`, React Aria's name for an item's key
 *          (STA-3297). The old `key` is a deprecated alias, accepted until @stackra/ui 0.36.0; an item gives one of
 *          the two, never both.
 * Boundary: a type only (ADR 0305); `itemIdOf` reads it.
 * Runtime: isomorphic
 * Governing contract: ADR 0303 decision 7 (one props vocabulary); STA-3297 (item identity is `id`).
 */

/** The identity of one item: `id`, or the deprecated `key`. */
export type ItemIdentity =
  | {
      /** A stable id, unique among its siblings; React keys the item by it. */
      readonly id: string;
      /** Not set when `id` is. */
      readonly key?: undefined;
    }
  | {
      /** Not set when the deprecated `key` is. */
      readonly id?: undefined;
      /**
       * The old name of `id`.
       *
       * @deprecated Use `id` (React Aria's name for an item's key, STA-3297); `key` is removed in version 0.36.0
       *   of this package.
       */
      readonly key: string;
    };
