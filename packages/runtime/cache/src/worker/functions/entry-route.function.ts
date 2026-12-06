/**
 * Stackra file contract:
 * Purpose: `entryRoute(scoped)` and the shard rule of the `durable_object` cache: a stored key (`<namespace>/<key>`)
 *          routes by its namespace and its key's first two `:` segments (`shop/Product:prd_1` for
 *          `shop/Product:prd_1:en`), so a key and every key it covers live in one `CacheObject`, and a `forget` of a
 *          key with two or more segments reads one object instead of every shard.
 * Boundary: pure and internal to the `./worker` entry. The namespace is URI-encoded by `storedCache`, so the first `/`
 *           always ends it; a key's parts are URI-encoded by `CacheKey.of`, so `:` only separates them. A key of one
 *           segment (`Product`, every product) routes alone, and a prefix shorter than two segments is answered by
 *           every shard (`coversOneRoute`). Routing by two segments keeps one record's variants together while
 *           records of one model still spread over the shards.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decision 2: namespaced keys, `forget` of covered keys).
 */

/** How many leading `:` segments of a key pick its object. */
const ROUTE_SEGMENTS = 2;

/**
 * The route of the stored key `scoped`: its namespace and the first two segments of its key.
 *
 * @example
 * entryRoute("shop/Product:prd_1:en"); // "shop/Product:prd_1"
 */
export function entryRoute(scoped: string): string {
  const slash = scoped.indexOf("/");
  const space = scoped.slice(0, slash + 1);
  return (
    space +
    scoped
      .slice(slash + 1)
      .split(":")
      .slice(0, ROUTE_SEGMENTS)
      .join(":")
  );
}
