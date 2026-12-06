# @stackra/locking

Stackra locking: the `Locks` service that runs work under named server-side locks, the `LockDriver` port behind it,
the memory, Postgres advisory-lock, Valkey and Durable Object drivers, the shared driver conformance suite and the
`LockingConfig` configuration (ADR 0103, ADR 0149, ADR 0542).

**Tier:** `tier:lib` (`packages/runtime/locking`). Entries `.`, `./contracts`, `./node`, `./worker` and `./testing`.
Depends on
`@stackra/contracts`, `@stackra/container`, `@stackra/config`, `@stackra/cache` (the `CacheLock` port), `@stackra/database`, `@stackra/errors`,
`@stackra/validation` and zod.

## What is here

| Symbol                            | Entry         | Use                                                                                |
| --------------------------------- | ------------- | ---------------------------------------------------------------------------------- |
| `Locks`                           | `.`           | `with(keys, ttl, work)` waits for the keys; `tryWith(keys, ttl, work)` never waits |
| `LockUnavailableError`            | `.`           | `lock_unavailable` (503, retryable): the keys stayed held for the whole wait       |
| `LockingConfig`, `LockingConfig$` | `.`           | key `locking`: `driver` (`postgres` default, `valkey`, `memory`, `durable_object`) |
| `LockingOptions`                  | `.`           | the shape of `LockingConfig`                                                       |
| `MemoryLockDriver`                | `.`           | the driver for tests and a single process                                          |
| `LocksCacheLockDriver`            | `.`           | @stackra/cache's `CacheLock` driver `locks`: a cache fill under `tryWith`          |
| `LockDriver`, `LockLease`         | `./contracts` | the port a driver implements, and the lease it gives                               |
| `PostgresLockDriver`              | `./node`      | the default driver: transaction-level advisory locks and a WAL-position token      |
| `ValkeyLockDriver`                | `./node`      | `valkey`: each key a Valkey string with a `PX` lifetime, one script per lease      |
| `DurableObjectLockDriver`         | `./worker`    | `durable_object`: locks in `LockObject` Durable Objects on Cloudflare Workers      |
| `LockObject`                      | `./worker`    | the Durable Object class the generated Workers entry exports and Runway binds      |
| `runLockConformance`              | `./testing`   | the shared suite every `LockDriver` passes; `LockConformanceOptions` tunes it      |

## Running work under a lock

```ts
import { Duration } from "@stackra/contracts";
import type { Locks } from "@stackra/locking";

export class StockService extends CrudService<StockLevel> {
  constructor(private readonly locks: Locks) {
    super();
  }

  reserve(lines: readonly StockLine[]): Promise<void> {
    const keys = lines.map((line) => StockLevel.lockKey(line.variantId));
    return this.locks.with(keys, Duration.seconds(5), async () => {
      // read, check and change the stock levels
    });
  }
}
```

- `Locks` sorts the keys and takes each once, so two calls with overlapping keys never wait on each other in a cycle.
- `with` waits at most `ttl` for keys another lease holds, then refuses `LockUnavailableError` without running the work.
- The lease is renewed every third of `ttl` while the work runs and released when it ends, however it ends. `ttl` is
  how long a lock outlives a holder that stopped renewing it; it is not a limit on the work.
- A key names its scope itself when it needs one: put a public id or the `ScopeRef` id in it. There is no
  `@WithLock`: inject `Locks` and call it.

## One runner per tick

```ts
const ran = await this.locks.tryWith(`scheduler.cron:${job}`, Duration.minutes(1), () =>
  this.dispatch(job),
);
```

`tryWith` runs the work only when every key is free now, and gives `true` when it ran. Every instance tries; one runs.

## One cache fill across instances

`LocksCacheLockDriver` is the `locks` driver of @stackra/cache's `CacheLock` port. With `cache.lock: locks`, a
`cache.remember(key, ttl, load, { lock: true })` miss runs `load` under `tryWith("cache.fill:<namespaced key>", fill.wait,
...)` on one instance; the others read the cache until the value lands (STA-1435). With the Postgres driver the lock
joins the running transaction and holds until it ends; the fill writes the cache before that, so the waiting instances
still see the value.

## Fencing tokens

The work receives its `LockLease`: its sorted `keys`, its `owner` (the id of the `Locks` that took it, one per process)
and its `token`, which is larger than every earlier lease's on the same key. A store that keeps the last token it saw
and refuses a write with a smaller one stops a holder whose lock lapsed from writing after the next holder (ADR 0149).

## Drivers

- **Postgres** (`./node`, default): `pg_try_advisory_xact_lock` on each key's 64-bit text hash. A lock taken inside
  the caller's transaction lasts until that transaction ends, so it covers the caller's commit and ends when its holder
  dies; outside a transaction, `Locks` opens one around the work. Each lease upserts its keys' rows in `locking.lock_tokens`
  (created by this package's migration `locking.0001_create_lock_tokens`) and its token is the WAL insert position
  just after: larger than every earlier lease's on those keys, never handed out twice even after a rollback, and with
  no Postgres sequence (ADR 0394).
- **Memory** (`.`): leases in process memory, expiry on the `Clock`. It serialises callers in one process only.
- **Valkey** (`./node`, `driver: valkey`): each key a Valkey string `<owner>:<token>` with a `PX` lifetime, a lease
  taken, renewed and released in one script, the token from one counter key. The server is the `LOCKING_VALKEY_URL`
  secret, keys are prefixed with `valkey.keyPrefix`. The lease ends with its TTL, so `Locks` renews it; a lapsed holder
  never frees or extends the next holder's lock. One endpoint (or a shared hash tag), not a sharded cluster.

## On Cloudflare Workers (ADR 0542)

`@stackra/locking/worker` holds locks in Durable Objects. Select it per environment in Runway:

```yaml
# runway.yaml, a Workers environment
config:
  locking:
    driver: durable_object
    durableObject: { binding: LOCKS, shards: 16 } # the defaults
```

- `DurableObjectLockDriver` hashes each key (FNV-1a) to one of `locking.durableObject.shards` `LockObject`s of the
  namespace bound as `locking.durableObject.binding`. Gen exports `LockObject` from the generated Worker entry and
  Runway renders its `durable_objects` binding and its `new_sqlite_classes` migration when config selects the driver.
  A missing binding fails the boot with a `TypeError` naming it.
- A lease inside one shard is one request. A lease across shards is taken shard by shard in ascending order, each
  provisional, then committed with the largest token: all keys or none, and a refused shard, a lapsed key or a fault
  rolls back every shard already taken. A fault also rolls back the shard it hit, since a lost answer can hide a
  granted hold; the rollback matches the attempt's own id, so it never frees another attempt's keys.
- Each shard keeps one fencing counter that only grows, so a key's tokens only grow and a released key leaves nothing
  in storage. Renewal and release match the owner and the token, so a lapsed holder never extends or frees the next
  holder's lock. A lease lapses after its ttl on the object's clock, and the object's alarm sweeps lapsed holds.
- `within` runs work as it is: there is no transaction to scope a lease to, so `Locks` renews it every third of the ttl,
  as with Valkey.
- **Changing `shards` moves keys between objects.** Change it only when no lease is in flight (no gradual rollout
  running two versions at once), or two holders could meet in different objects.

`PostgresLockDriver` is worker-safe too (`runtimes: ["node", "worker"]`): over Hyperdrive it holds no session state,
because its lock is `pg_try_advisory_xact_lock` (transaction-scoped) and its token row and WAL read run in the same
transaction.

## Conformance

`runLockConformance(make, options)` (`./testing`) runs the port's rules on any driver and returns each case's missed
rules, free of any test framework: `lock.exclusive`, `lock.all-or-none`, `lock.fencing`, `lock.renew`,
`lock.release-own` and `lock.ttl`. Every driver `make` gives within one run shares one store; `options.elapse` lets a
driver on an injected `Clock` move it, and `options.skip` leaves out a case a driver documents it cannot meet.

| Driver           | Tier                 | Skips                                                              |
| ---------------- | -------------------- | ------------------------------------------------------------------ |
| `memory`         | unit                 | none                                                               |
| `durable_object` | unit (in-memory DOs) | none                                                               |
| `valkey`         | integration (Docker) | none                                                               |
| `postgres`       | integration          | `lock.ttl`, `lock.renew`: a transaction lock lapses only with it   |
