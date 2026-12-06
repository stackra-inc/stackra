/**
 * Stackra file contract:
 * Purpose: `coversOneRoute(prefix)`, whether every stored key a `forget` of `prefix` can cover routes to the one object
 *          of `entryRoute(prefix)`: true when the key part of `prefix` has at least two `:` segments.
 * Boundary: pure and internal to the `./worker` entry. A covered key is the prefix itself or the prefix and `:` and
 *           more, so with two segments in the prefix its first two segments are the prefix's own. A shorter prefix (a
 *           whole model, or a namespace for `flush`) is asked of every shard.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decision 2).
 */

/**
 * Whether the keys `prefix` covers all live in one object.
 *
 * @example
 * coversOneRoute("shop/Product:prd_1"); // true
 * coversOneRoute("shop/Product"); // false: every product, across shards
 */
export function coversOneRoute(prefix: string): boolean {
  const key = prefix.slice(prefix.indexOf("/") + 1);
  return key.split(":").length >= 2;
}
