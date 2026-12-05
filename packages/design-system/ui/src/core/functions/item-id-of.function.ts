/**
 * Stackra file contract:
 * Purpose: `itemIdOf`, an item's id whichever name it came under (STA-3297): `id`, else the deprecated `key`, with a
 *          development warning for the old name once per component.
 * Boundary: a pure read plus the optional development warning; the caller passes whether it is in development.
 * Runtime: isomorphic
 * Governing contract: ADR 0303 decision 7; STA-3297 (item identity is `id`).
 */
import type { ItemIdentity } from "#contracts/types/item-identity.type";
import { warnDeprecatedProp } from "#core/functions/warn-deprecated-prop.function";

/**
 * The id of `item`.
 *
 * @param item - an item with `id`, or the deprecated `key`.
 * @param component - the component that reads it, for the warning (`"BarList"`).
 * @param isDevelopment - true to warn when the item uses `key`; core layout functions pass false.
 * @returns the item's id.
 * @example
 * itemIdOf({ key: "riyadh" }, "BarList", process.env.NODE_ENV !== "production"); // "riyadh", and one warning
 */
export function itemIdOf(item: ItemIdentity, component = "item", isDevelopment = false): string {
  if (item.id !== undefined) return item.id;
  if (isDevelopment) warnDeprecatedProp(`${component} item`, "key", "id");
  return item.key;
}
