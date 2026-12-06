/**
 * Stackra file contract:
 * Purpose: `forgetBatcher(send, limit)`, the delete path of the `durable_object` cache: each `forget(shard, key)` call
 *          made in one turn of the event loop joins one batch per shard, and each batch goes to its object as `forget`
 *          requests of at most `limit` keys, so a `flush`, a `forgetTag` or a `forget` of a whole model costs a few
 *          requests per shard instead of one request per key (which would run into the Workers subrequest limit on
 *          a large cache).
 * Boundary: pure scheduling, internal to the `./worker` entry. A batch is held for one microtask only: the microtask
 *           queue drains before the runtime delivers another event, so a batch never mixes two requests' calls and
 *           every request is sent from the context of the call that opened the batch. Each call settles with its own
 *           chunk's request: it resolves when that request succeeded and rejects with that request's error, so a
 *           fault is never hidden from the caller. A key asked twice in one batch is sent once.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decision 1: a store failure rejects the call).
 */

/** One waiting `forget` call: its key and how to settle it. */
type Waiting = {
  readonly key: string;
  readonly resolve: () => void;
  readonly reject: (error: unknown) => void;
};

/**
 * A `forget(shard, key)` that batches the calls of one turn by shard.
 *
 * @param send - sends one `forget` of `keys` to the object of `shard`.
 * @param limit - the most keys one request carries (the object's and the runtime's batch delete limit).
 * @example
 * const forget = forgetBatcher((shard, keys) => callCacheObject(objects, shard, { op: "forget", keys }), 128);
 * await Promise.all(names.map((name) => forget(shardOf(name), name)));
 */
export function forgetBatcher(
  send: (shard: number, keys: readonly string[]) => Promise<unknown>,
  limit: number,
): (shard: number, key: string) => Promise<void> {
  /** The batches of the current turn by shard, or `undefined` when none is open. */
  let open: Map<number, Waiting[]> | undefined;

  /** Sends every batch of a closed turn, chunk by chunk, and settles each call with its chunk's request. */
  const dispatch = (batches: ReadonlyMap<number, readonly Waiting[]>): void => {
    for (const [shard, waiting] of batches)
      for (let start = 0; start < waiting.length; start += limit) {
        const chunk = waiting.slice(start, start + limit);
        const keys = [...new Set(chunk.map((call) => call.key))];
        // Started from a resolved promise, so a synchronous throw of `send` rejects the chunk instead of escaping.
        Promise.resolve()
          .then(async () => send(shard, keys))
          .then(
            () => {
              for (const call of chunk) call.resolve();
            },
            (error: unknown) => {
              for (const call of chunk) call.reject(error);
            },
          );
      }
  };

  return (shard, key) =>
    new Promise<void>((resolve, reject) => {
      let batches = open;
      if (batches === undefined) {
        const opened = new Map<number, Waiting[]>();
        batches = opened;
        open = opened;
        queueMicrotask(() => {
          open = undefined;
          dispatch(opened);
        });
      }
      const waiting = batches.get(shard) ?? [];
      waiting.push({ key, resolve, reject });
      batches.set(shard, waiting);
    });
}
