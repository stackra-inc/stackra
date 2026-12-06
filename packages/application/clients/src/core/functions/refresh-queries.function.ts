/**
 * Stackra file contract:
 * Purpose: `refreshQueries`, makes a write's targets stale in the server-state cache: a query ref by its key prefix,
 *          one input by `[Query.key, input]`. Batched, every write that settles in the same turn of the event loop
 *          shares one refresh, so a bulk action or a save and its follow-up refetch each query once.
 * Boundary: TanStack `invalidateQueries` only; nothing is sent here. A batch is per `QueryClient` and flushes on the
 *           next macrotask; a target already covered by its query's whole-prefix target in the batch is dropped.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { QueryClient, QueryKey } from "@tanstack/query-core";

import { queryKeyOf } from "#core/functions/query-key-of.function";
import type { QueryTarget } from "#core/types/query-target.type";

/** The keys waiting for the next flush of one client, and that flush. */
interface Batch {
  readonly keys: Map<string, QueryKey>;
  readonly done: Promise<void>;
}

const batches = new WeakMap<QueryClient, Batch>();

/** The key prefix of `target`. */
function keyOf(target: QueryTarget): QueryKey {
  return typeof target === "function" ? [target.key] : queryKeyOf(target.query, target.input);
}

/** Invalidates `keys`, skipping one whose query's whole prefix is also there. */
async function invalidate(client: QueryClient, keys: Iterable<QueryKey>): Promise<void> {
  const all = [...keys];
  const whole = new Set(all.filter((key) => key.length === 1).map((key) => key[0]));
  await Promise.all(
    all
      .filter((key) => key.length === 1 || !whole.has(key[0]))
      .map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}

/**
 * Makes `targets` stale in `client`; with `batch`, together with every other batched write of this turn.
 *
 * @example
 * await refreshQueries(cache.client, [ListOrdersQuery, queryTarget(GetOrderQuery, { orderId })], { batch: true });
 */
export function refreshQueries(
  client: QueryClient,
  targets: readonly QueryTarget[],
  options: { readonly batch?: boolean } = {},
): Promise<void> {
  if (targets.length === 0) return Promise.resolve();
  if (options.batch !== true) return invalidate(client, targets.map(keyOf));
  let batch = batches.get(client);
  if (batch === undefined) {
    const keys = new Map<string, QueryKey>();
    const done = new Promise<void>((resolve, reject) => {
      setTimeout(() => {
        batches.delete(client);
        invalidate(client, keys.values()).then(resolve, reject);
      }, 0);
    });
    batch = { keys, done };
    batches.set(client, batch);
  }
  for (const key of targets.map(keyOf)) batch.keys.set(JSON.stringify(key), key);
  return batch.done;
}
