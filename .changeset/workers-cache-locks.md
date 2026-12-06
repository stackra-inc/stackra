---
"@stackra/cache": minor
"@stackra/locking": minor
---

Fill the Durable Object lock and cache drivers of the Cloudflare Workers target (ADR 0542, STA-3397).

- `@stackra/locking/worker`: `DurableObjectLockDriver` (`locking.driver: durable_object`) holds each key in the
  `LockObject` shard its key hashes to. A lease across shards is taken all or none, with a fencing token from a
  shard-wide counter that only grows; renewal and release match the owner and the token, and a lease lapses after its
  ttl on the object's clock, with lapsed holds swept by the object's alarm.
- `PostgresLockDriver` is marked worker-safe (`runtimes: ["node", "worker"]`): it holds no session state.
- `@stackra/locking/testing`: `runLockConformance` runs the port's rules (`lock.exclusive`, `lock.all-or-none`,
  `lock.fencing`, `lock.renew`, `lock.release-own`, `lock.ttl`) on any driver; the memory, Durable Object, Valkey and
  Postgres drivers pass it. The package gains an integration tier (`test:int`).
- `@stackra/cache/worker`: `DurableObjectCacheDriver` (`cache.driver: durable_object`) is a stored cache over
  `CacheObject` shards, consistent across isolates, with an atomic `add`. Keys route by namespace and their first two
  segments, so `forget` of a record asks one object.
- `WorkersCacheDriver` (KV) now checks that its binding is a whole KV namespace and refuses a key past KV's 512 bytes
  with a clear `RangeError` before KV is called.
- `@stackra/cache/testing`: `runCacheConformance(make, options)` hands `make` a `CacheConformanceHarness` (a namespace
  and a clock the suite moves) and runs `cache.put-get`, `cache.forget`, `cache.tags`, `cache.remember`, `cache.add` and
  `cache.namespace`; every shipped driver passes it, the per-driver namespace test now being its `cache.namespace` case.
