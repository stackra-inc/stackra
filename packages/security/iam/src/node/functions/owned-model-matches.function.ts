/**
 * Stackra file contract:
 * Purpose: `ownedModelMatches(permission, modelName)`, whether a `.own` call's read filter narrows a read of the model
 *          named `modelName`: the permission's entity segment (`tickets.ticket.read` → `ticket`) is the model's
 *          snake_case name (`Ticket` → `ticket`, `InboxMessage` → `inbox_message`), or the permission has no entity
 *          segment (`people.read`), when every model the call reads is narrowed.
 * Boundary: pure and internal to `IamVisibilityFilterDriver`. Gen derives a model's permissions as
 *           `<module>.<model_snake>.<verb>`, and the model key lives nowhere on the class at runtime, so the entity
 *           segment is the link; the module segment is not compared (one service rarely holds two models of one name,
 *           and a wrong match only narrows more). It decides nothing about grants.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (amendment of 2026-12-09, STA-3980: the `.own` suffix narrows its model's reads).
 */

/** `InboxMessage` → `inbox_message`. */
const snakeOf = (name: string): string =>
  name
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();

/**
 * Whether `permission`'s model is the one named `modelName`.
 *
 * @example
 * ownedModelMatches("tickets.ticket.read", "Ticket"); // true
 * ownedModelMatches("tickets.ticket.read", "Category"); // false: a lookup inside the call
 * ownedModelMatches("people.read", "Person"); // true: no entity segment, so every model is narrowed
 */
export function ownedModelMatches(permission: string, modelName: string): boolean {
  const segments = permission.split(".");
  if (segments.length < 3) return true;
  return segments.at(-2) === snakeOf(modelName);
}
