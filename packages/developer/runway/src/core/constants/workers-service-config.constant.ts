/**
 * Stackra file contract:
 * Purpose: `WORKERS_SERVICE_CONFIG`, the Workers target's preset of service config defaults (ADR 0542 decisions 4 and
 *          9): the driver each port takes when a service runs on Cloudflare Workers, by config key. Queues and the
 *          broker on `cloudflare_queues`, the database through `hyperdrive`, locks and the shared cache on
 *          `durable_object`, the edge guard's nonce store on `cache`, so a nonce claimed in one isolate is refused
 *          in every other through the Durable Object cache's atomic `add` (the `memory` store is per isolate, and the
 *          `workers` KV cache has no atomic add), and the outbox's `EventPublisher` on `broker`, so the relay's Cron
 *          Trigger publishes integration events to Cloudflare Queues through `queue.broker` (the `inbox` driver is
 *          Node only, STA-3846). `stackra create --target workers` writes it into each deployed
 *          environment's `defaults.service.config` of the root `runway.yaml`, where it stays a value the owner edits.
 * Boundary: data only; frozen. The schema defaults in code stay the self-hosted ones (`memory`, `postgres`), so
 *           nothing selects a Workers driver unless this preset or the owner's own value does. A key belongs to the
 *           package whose config class reads it (`cache` to @stackra/cache, `app.edge` to @stackra/app), so a service
 *           that takes the preset installs those packages.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 4, 5 and 9); ADR 0296 (decision 1: `defaults.service.config`); ADR 0519.
 */

/** The Workers target's service config defaults: config key to its fields. */
export const WORKERS_SERVICE_CONFIG: Readonly<Record<string, Readonly<Record<string, unknown>>>> =
  Object.freeze({
    queue: Object.freeze({
      driver: "cloudflare_queues",
      broker: Object.freeze({ driver: "cloudflare_queues" }),
    }),
    database: Object.freeze({ driver: "hyperdrive" }),
    locking: Object.freeze({ driver: "durable_object" }),
    cache: Object.freeze({ driver: "durable_object" }),
    "app.edge": Object.freeze({ nonces: "cache" }),
    // The relay publishes through the broker, which `queue.broker.driver` above puts on Cloudflare Queues.
    outbox: Object.freeze({ publisher: "broker" }),
  });
