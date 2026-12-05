/**
 * Stackra file contract:
 * Purpose: `ItemIdentity`, how a collection or chart item names itself: `id`, React Aria's name for an item's key
 *          (STA-3297). The old `key` is a deprecated alias, accepted until version 0.36.0 of this package. An
 *          interface, so an app's own `interface Row extends BarListItem` keeps compiling; `itemIdOf` reads the id and,
 *          in development, warns when an item gives both names or neither.
 * Boundary: a type only (ADR 0305).
 * Runtime: isomorphic
 * Governing contract: ADR 0303 decision 7 (one props vocabulary); STA-3297 (item identity is `id`; review M2).
 */

/** The identity of one item: give `id` (or, until 0.36.0, the deprecated `key`), and read it with `itemIdOf`. */
export interface ItemIdentity {
  /** A stable id, unique among its siblings; React keys the item by it. */
  readonly id?: string | undefined;
  /**
   * The old name of `id`.
   *
   * @deprecated Use `id` (React Aria's name for an item's key, STA-3297); `key` is removed in version 0.36.0
   *   of this package.
   */
  readonly key?: string | undefined;
}
