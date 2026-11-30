/**
 * Stackra file contract:
 * Purpose: `schemaKeyOf`, the manifest schema key a JSON Schema `$ref` points to (`#/schemas/shop.Order` is
 *          `shop.Order`), the key `encoreWireTypes` and `checkEncoreEndpoints` look schemas up by.
 * Boundary: pure; a value that is not a `{ $ref }` into `#/schemas/` has no key.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2934 note); ADR 0294 (the manifest's `schemas`).
 */

/**
 * The schema key `value` references, or undefined when it is not a manifest schema reference.
 *
 * @param value - a JSON Schema node, such as a manifest entry's `input`.
 * @example
 * schemaKeyOf({ $ref: "#/schemas/shop.CancelOrderInput" }); // "shop.CancelOrderInput"
 */
export function schemaKeyOf(value: unknown): string | undefined {
  const ref =
    typeof value === "object" && value !== null ? (value as { $ref?: unknown }).$ref : undefined;
  return typeof ref === "string" && ref.startsWith("#/schemas/")
    ? ref.slice("#/schemas/".length)
    : undefined;
}
