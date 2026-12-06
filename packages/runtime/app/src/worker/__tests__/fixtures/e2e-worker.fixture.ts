/**
 * Stackra file contract:
 * Purpose: the end-to-end fixture service of the Workers target (ADR 0542 decision 11): one Worker module that the
 *          `workers-e2e.worker.test.ts` bundles with wrangler and runs on real workerd through Miniflare. It is a small
 *          Stackra service built only from the published entries a generated Workers entry imports
 *          (`@stackra/app/worker`, which the test's build config aliases to this package's own build, and each other
 *          package's `./worker` and `.` entries), so it proves the runtime pieces together, not one by one:
 *          - HTTP through `createWorkerService`: every request passes the service's `RequestGuard`
 *            (`E2eScopeGuard`, which refuses a request without a valid `x-e2e-scope` header), then a route of the
 *            route table runs its handler in the request container.
 *          - Postgres through Hyperdrive: `Database` is selected by configuration (`database.driver: hyperdrive`, from
 *            Runway's values of the running environment), connected by the boot hook as gen's `boot.worker` does, and
 *            every invocation runs inside `hyperdriveInvocation`. Tenant rows are written and read inside
 *            `Database.withScope`, so row-level security (`app.scope_id`) decides what a tenant sees; one route reads
 *            with no scope at all, which must see nothing (fail closed). Notes go through MikroORM itself (an
 *            `E2eNote` persisted, flushed, found and hydrated), on the pre-compiled entity functions the test generated
 *            for `E2E_ENTITIES` (`stackra-e2e-orm-functions`), because workerd refuses `new Function`.
 *          - Cloudflare Queues: a route publishes through `CloudflareQueuesBrokerPublisherDriver`; the queue handler
 *            stores each delivered message in its tenant's scope and acknowledges it.
 *          - Cron Triggers: the `scheduled` handler is `dispatchScheduled` over a plan whose named task records the
 *            firing's scheduled time.
 *          - Durable Objects and R2: routes take and contend a lock (`DurableObjectLockDriver`), put, read and forget a
 *            cache entry (`DurableObjectCacheDriver`), and write, list, read and delete a file (`R2FileSystemDriver`).
 * Boundary: test data only; never published (`src/**\/__tests__` is outside every entry). Every binding name is the
 *           shipped config default (`HYPERDRIVE`, `LOCKS`, `CACHE_OBJECTS`, `FILES`) or named in this file's config
 *           values (`QUEUE_E2E_EVENTS`); the test binds the same names. No Cloudflare API is imported here: the drivers
 *           read their bindings themselves. No `node:` built-in beyond what `nodejs_compat` provides is reached.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1 to 5, 10 and 11); ADR 0140 (the error envelope); `.agents/rules/tenancy.md`
 *                     (two layers, fail closed).
 */
import {
  CorsConfig,
  createWorkerService,
  HttpConfig,
  RequestGuard,
  VisitorConfig,
} from "@stackra/app/worker";
import type { WorkerRoute } from "@stackra/app/worker";
import {
  CacheConfig,
  CacheKey,
  LocalCacheLockDriver,
  NoneCacheMetricsDriver,
  SharedCacheNamespaceDriver,
} from "@stackra/cache";
import { CacheObject, DurableObjectCacheDriver } from "@stackra/cache/worker";
import { buildConfig, MemorySecretStoreDriver } from "@stackra/config";
import { Module, SystemClockDriver } from "@stackra/container";
import type { Container, Wiring } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import type { ScopeRef } from "@stackra/contracts";
import { Database, DatabaseConfig } from "@stackra/database";
import { HyperdriveDatabaseDriver, hyperdriveInvocation } from "@stackra/database/worker";
import { UnauthenticatedError } from "@stackra/errors";
import { FilesystemConfig } from "@stackra/filesystem";
import { R2FileSystemDriver } from "@stackra/filesystem/worker";
import { LockingConfig } from "@stackra/locking";
import { DurableObjectLockDriver, LockObject } from "@stackra/locking/worker";
import { BrokerConfig } from "@stackra/queue";
import { CloudflareQueuesBrokerPublisherDriver } from "@stackra/queue/worker";
import type { CronTriggerPlan } from "@stackra/scheduler/worker";
import { dispatchScheduled } from "@stackra/scheduler/worker";
import compiledFunctions from "stackra-e2e-orm-functions";

import { E2E_ENTITIES, E2eNote } from "./e2e-entities.fixture";

/** The topic the events route publishes to, and the producer binding configuration maps it to. */
const TOPIC = "e2e.events";

/** A scope key as the guard accepts it: lower-case letters only, so it is also an `ltree` label. */
const SCOPE_KEY = /^[a-z]{1,32}$/;

/** The header that names the calling tenant's scope key. */
const SCOPE_HEADER = "x-e2e-scope";

/** The Cron Trigger the test fires, and what it runs: no scheduler tick, one named task. */
const CRON = "*/5 * * * *";
const CRON_PLAN: CronTriggerPlan = { [CRON]: { tick: false, fire: [], tasks: ["mark"] } };

/**
 * Refuses a request with no valid tenant header (401 through the router's guard answer). The service's only guard, so
 * every route and the queue publisher run for a named tenant.
 */
class E2eScopeGuard extends RequestGuard {
  check(request: Request): void {
    if (!SCOPE_KEY.test(request.headers.get(SCOPE_HEADER) ?? ""))
      throw UnauthenticatedError.create();
  }
}

/** What the cache route's entries are named after: a cache key is made only by `CacheKey.of(Owner, ...parts)`. */
class E2eGreeting {}

/** The root module of the fixture service. */
class E2eModule extends Module({}) {}

/** The scope of `key`, as the tenancy layer would hand it: its id and its one-label path. */
function scopeOf(key: string): ScopeRef {
  return { id: `scp_${key}` as ScopeRef["id"], path: key };
}

/** The scope key a guarded request named (the guard already checked it). */
function scopeKeyOf(request: Request): string {
  return request.headers.get(SCOPE_HEADER) ?? "";
}

/** Runs one SQL statement on the invocation's connection and answers its rows. */
function sql<T>(database: Database, text: string, params: readonly unknown[] = []): Promise<T[]> {
  return database.em().execute(text, [...params]) as Promise<T[]>;
}

/**
 * The Durable Object, R2 and Queues drivers of the isolate, each built once from its configuration's shipped defaults
 * (plus the topic's producer binding), as the generated wiring would build the configured candidate.
 */
interface EdgeDrivers {
  readonly lock: DurableObjectLockDriver;
  readonly cache: DurableObjectCacheDriver;
  readonly files: R2FileSystemDriver;
  readonly broker: CloudflareQueuesBrokerPublisherDriver;
}

let edge: EdgeDrivers | undefined;

/** The isolate's edge drivers, built on first use (inside an invocation, where the bindings are readable). */
function edgeDrivers(): EdgeDrivers {
  edge ??= {
    lock: new DurableObjectLockDriver(buildConfig(LockingConfig)),
    cache: new DurableObjectCacheDriver(
      buildConfig(CacheConfig),
      new SharedCacheNamespaceDriver(),
      new SystemClockDriver(),
      new LocalCacheLockDriver(),
      new NoneCacheMetricsDriver(),
    ),
    files: new R2FileSystemDriver(buildConfig(FilesystemConfig), new MemorySecretStoreDriver()),
    broker: new CloudflareQueuesBrokerPublisherDriver(
      buildConfig(BrokerConfig, {
        values: { cloudflareQueues: { bindings: { [TOPIC]: "QUEUE_E2E_EVENTS" } } } as never,
      }),
    ),
  };
  return edge;
}

/** The fixture's routes: notes per tenant, the unscoped read, the queue round trip, ticks, locks, cache and files. */
const ROUTES: WorkerRoute[] = [
  {
    method: "POST",
    path: "/notes",
    anonymous: true,
    execute: async (container, input, _actor, request) => {
      const database = container.get(Database);
      const body = String((input as { readonly body?: unknown }).body ?? "");
      const scope = scopeOf(scopeKeyOf(request));
      // through the ORM: the entity is built, snapshotted and inserted by MikroORM's compiled functions
      const id = await database.withScope(scope, async () => {
        const em = database.em();
        const note = em.create(E2eNote, { scopeId: scope.id, body });
        em.persist(note);
        await em.flush();
        return note.id;
      });
      return { stored: typeof id === "number" };
    },
  },
  {
    method: "GET",
    path: "/notes",
    anonymous: true,
    execute: async (container, _input, _actor, request) => {
      const database = container.get(Database);
      // through the ORM: each row is hydrated into an `E2eNote` by MikroORM's compiled hydrator
      const notes = await database.withScope(scopeOf(scopeKeyOf(request)), () =>
        database.em().find(E2eNote, {}, { orderBy: { id: "asc" } }),
      );
      return { notes: notes.map((note) => note.body) };
    },
  },
  {
    // No scope set: row-level security must answer no row of any tenant.
    method: "GET",
    path: "/notes/unscoped",
    anonymous: true,
    execute: async (container) => {
      const database = container.get(Database);
      const rows = await database.transaction(() =>
        sql<{ count: string }>(database, "select count(*)::text as count from e2e.notes"),
      );
      return { count: Number(rows[0]?.count ?? "-1") };
    },
  },
  {
    method: "POST",
    path: "/events",
    anonymous: true,
    execute: async (_container, input, _actor, request) => {
      const text = String((input as { readonly text?: unknown }).text ?? "");
      await edgeDrivers().broker.publish(TOPIC, {
        id: `msg_${crypto.randomUUID()}`,
        body: { scope: scopeKeyOf(request), text },
      } as never);
      return { published: true };
    },
  },
  {
    method: "GET",
    path: "/inbox",
    anonymous: true,
    execute: async (container, _input, _actor, request) => {
      const database = container.get(Database);
      const rows = await database.withScope(scopeOf(scopeKeyOf(request)), () =>
        sql<{ text: string }>(database, "select text from e2e.inbox order by id"),
      );
      return { inbox: rows.map((row) => row.text) };
    },
  },
  {
    method: "GET",
    path: "/ticks",
    anonymous: true,
    execute: async (container) => {
      const database = container.get(Database);
      const rows = await database.transaction(() =>
        sql<{ cron: string; at: string }>(
          database,
          "select cron, to_char(at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as at from e2e.ticks order by id",
        ),
      );
      return { ticks: rows };
    },
  },
  {
    method: "POST",
    path: "/locks",
    anonymous: true,
    execute: async (_container, input) => {
      const key = `e2e:${String((input as { readonly key?: unknown }).key ?? "")}`;
      const { lock } = edgeDrivers();
      const ttl = Duration.seconds(30);
      const first = await lock.tryAcquire([key], "owner-a", ttl);
      const contended = await lock.tryAcquire([key], "owner-b", ttl);
      if (first !== undefined) await lock.release(first);
      const after = await lock.tryAcquire([key], "owner-b", ttl);
      if (after !== undefined) await lock.release(after);
      return {
        first: first !== undefined,
        contended: contended === undefined,
        after: after !== undefined,
        // the fencing token grows with every grant of the key
        fenced: first !== undefined && after !== undefined && after.token > first.token,
      };
    },
  },
  {
    method: "POST",
    path: "/cache",
    anonymous: true,
    execute: async (_container, input) => {
      const name = String((input as { readonly key?: unknown }).key ?? "");
      const key = CacheKey.of(E2eGreeting, name);
      const { cache } = edgeDrivers();
      await cache.put(key, { kept: true }, Duration.seconds(60));
      const stored = await cache.get<{ kept: boolean }>(key);
      await cache.forget(key);
      const forgotten = await cache.get(key);
      return { stored: stored?.kept === true, forgotten: forgotten === undefined };
    },
  },
  {
    method: "POST",
    path: "/files",
    anonymous: true,
    execute: async (_container, input) => {
      const path = `e2e/${String((input as { readonly name?: unknown }).name ?? "")}.txt`;
      const { files } = edgeDrivers();
      await files.write(path, "hello from workerd");
      const listed = await files.list("e2e/");
      const read = new TextDecoder().decode(await files.read(path));
      const deleted = await files.delete(path);
      return { listed: listed.includes(path), read, deleted, gone: !(await files.exists(path)) };
    },
  },
];

/** The fixture's wiring: the guard, the configs the router reads, and `Database` selected by configuration. */
const wiring: Wiring = {
  member: "e2e",
  root: E2eModule,
  modules: { e2e: { exports: [], dependsOn: [], type: E2eModule } },
  bindings: [{ module: "e2e", kind: "service", provide: E2eScopeGuard }],
  config: [
    { key: "app.cors", provide: CorsConfig },
    { key: "app.http", provide: HttpConfig },
    { key: "app.visitor", provide: VisitorConfig },
    { key: "database", provide: DatabaseConfig },
  ],
  drivers: [
    {
      port: Database,
      selectedBy: "config:database.driver",
      candidates: { hyperdrive: () => Promise.resolve(HyperdriveDatabaseDriver) },
    },
  ],
};

/**
 * Connects the isolate's Hyperdrive database from the bound `DatabaseConfig`, as gen's `boot.worker` does, with the
 * fixture's entities and the entity functions the test compiled for exactly those (no code generated in workerd).
 */
async function boot(container: Container): Promise<void> {
  const config = container.get(DatabaseConfig);
  await HyperdriveDatabaseDriver.connect({
    binding: config.hyperdrive.binding,
    timeouts: config.timeouts,
    entities: E2E_ENTITIES,
    compiledFunctions,
  });
}

/** The service: what the runtime calls. */
export default createWorkerService(wiring as never, {
  routes: ROUTES,
  scopes: [hyperdriveInvocation],
  boot,
  // Runway's values of the environment the test runs in: the configuration picks the Workers drivers.
  runway: { test: { database: { driver: "hyperdrive" } } } as never,
  queues: {
    "e2e-events": async (batch, container) => {
      const database = container.get(Database);
      for (const message of batch.messages) {
        const { scope: key, text } = (
          message.body as { readonly body: { scope: string; text: string } }
        ).body;
        // oxlint-disable-next-line no-await-in-loop -- one message after another, each in its own tenant's scope
        await database.withScope(scopeOf(key), () =>
          sql(database, "insert into e2e.inbox (scope_id, text) values (?, ?)", [
            scopeOf(key).id,
            text,
          ]),
        );
        message.ack();
      }
    },
  },
  crons: {
    [CRON]: (controller, container) =>
      dispatchScheduled(controller, container as Container, CRON_PLAN, {
        mark: async (scoped, at) => {
          const database = scoped.get(Database);
          await database.transaction(() =>
            sql(database, "insert into e2e.ticks (cron, at) values (?, ?)", [
              CRON,
              at.toISOString(),
            ]),
          );
        },
      }),
  },
});

// The Durable Object classes the drivers bind, exported for wrangler and Miniflare.
export { CacheObject, LockObject };
