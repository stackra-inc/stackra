/**
 * Stackra file contract:
 * Purpose: `itemIdOf`, an item's id whichever name it came under (STA-3297): `id`, else the deprecated `key`, else
 *          an empty string; in development it warns once for the old name, and for an item that gives both names or
 *          neither (review M2: the type is an interface, so the runtime checks that exactly one is set).
 * Boundary: a pure read plus the optional development warning; the caller passes whether it is in development.
 * Runtime: isomorphic
 * Governing contract: ADR 0303 decision 7; STA-3297 (item identity is `id`).
 */
import type { ItemIdentity } from "#contracts/types/item-identity.type";
import { warnDeprecatedProp } from "#core/functions/warn-deprecated-prop.function";
import { warnItemIdentity } from "#core/functions/warn-item-identity.function";

/**
 * The id of `item`.
 *
 * @param item - an item with `id`, or the deprecated `key`.
 * @param component - the component that reads it, for the warning (`"BarList"`).
 * @param isDevelopment - true to warn when the item uses `key`; core layout functions pass false.
 * @returns the item's id; an empty string when it has none.
 * @example
 * itemIdOf({ key: "riyadh" }, "BarList", process.env.NODE_ENV !== "production"); // "riyadh", and one warning
 */
export function itemIdOf(item: ItemIdentity, component = "item", isDevelopment = false): string {
  if (isDevelopment) {
    // the type allows both or neither (so an app's interface can extend it); the runtime asks for exactly one
    if (item.id !== undefined && item.key !== undefined)
      warnItemIdentity(`${component} item gives both \`id\` and \`key\`; \`id\` is used`);
    else if (item.id === undefined && item.key === undefined)
      warnItemIdentity(`${component} item gives neither \`id\` nor \`key\``);
    else if (item.id === undefined) warnDeprecatedProp(`${component} item`, "key", "id");
  }
  return item.id ?? item.key ?? "";
}
