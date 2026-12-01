/**
 * Stackra file contract:
 * Purpose: unit tests of `checkEncoreNameLock`: an unchanged name passes; a changed database, topic or CronJob name
 *          fails with `identity_changed` and a fix that adopts the locked name; the change passes with
 *          `@Renamed(<locked name>)` on the class, or once the locked name is adopted; a resource whose subject
 *          changed too (a renamed event) is paired by its class; an event version bump and a removal pass.
 * Boundary: test only; hand-built manifests.
 * Runtime: node (vitest)
 *          A keyspace the app declares itself (STA-2949) locks its pattern, with a fix that adopts it declared
 *          elsewhere, and may move to another cluster.
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 20 and 22); ADR 0305 (rule 5); STA-2933;
 *                     STA-2949.
 */
import type { EncoreResource, StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { checkEncoreNameLock } from "#core/functions/check-encore-name-lock.function";

/** A manifest of the shop service with these Encore resources. */
function shop(resources: readonly EncoreResource[]): StackraManifest {
  return {
    member: "shop",
    package: "@acme/service-shop",
    version: "0.1.0",
    encore: { resources },
  };
}

/** The resources the committed manifest locked. */
const LOCKED: readonly EncoreResource[] = [
  { kind: "service", subject: "service", name: "orders", class: "ShopModule", adopted: true },
  { kind: "database", subject: "database", name: "orders", class: "ShopModule", adopted: true },
  { kind: "topic", subject: "shop.order.paid.v1", name: "order-paid", class: "OrderPaid" },
  {
    kind: "subscription",
    subject: "shop.order.paid.v1",
    name: "ship-on-order-paid",
    class: "ShipOnOrderPaidListener",
  },
  { kind: "cron", subject: "scheduler-schedules", name: "orders-schedules" },
];

/** `LOCKED` with one resource replaced. */
function changed(slot: string, change: Partial<EncoreResource>): EncoreResource[] {
  return LOCKED.map((row) => (`${row.kind} ${row.subject}` === slot ? { ...row, ...change } : row));
}

describe("checkEncoreNameLock", () => {
  it("passes the locked names, and a manifest with none locked", () => {
    expect(checkEncoreNameLock(shop(LOCKED), shop(LOCKED), new Map())).toEqual([]);
    const bare: StackraManifest = {
      member: "shop",
      package: "@acme/service-shop",
      version: "0.1.0",
    };
    expect(checkEncoreNameLock(bare, shop(LOCKED), new Map())).toEqual([]);
  });

  it("fails a changed cluster, keyspace or secret name, saying what Encore would lose and how to adopt it (STA-2935)", () => {
    const locked: EncoreResource[] = [
      ...LOCKED,
      {
        kind: "cluster",
        subject: "cache",
        name: "academorix",
        adopted: true,
        evictionPolicy: "noeviction",
      },
      { kind: "keyspace", subject: "cache.entries", name: "shop/entries/:key", adopted: true },
      { kind: "secret", subject: "STRIPE_SECRET_KEY", name: "StripeSecretKey", adopted: true },
    ];
    const derived: Readonly<Record<string, string>> = {
      cluster: "shop-cache",
      keyspace: "shop/cache-entries/:key",
      secret: "STRIPE_SECRET_KEY",
    };
    const next = locked.map((row) => {
      const name = derived[row.kind];
      if (name === undefined) return row;
      return row.kind === "cluster"
        ? { kind: row.kind, subject: row.subject, name, evictionPolicy: "noeviction" }
        : { kind: row.kind, subject: row.subject, name };
    });
    const errors = checkEncoreNameLock(shop(locked), shop(next), new Map());
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["identity_changed", "cluster cache"],
      ["identity_changed", "keyspace cache.entries"],
      ["identity_changed", "secret STRIPE_SECRET_KEY"],
    ]);
    expect(errors[0]?.message).toContain("empty (every cached value gone)");
    expect(errors[0]?.fix).toBe(
      'keep it with `encore: { cluster: { name: "academorix", evictionPolicy: "noeviction" } }` in defineService',
    );
    expect(errors[2]?.message).toContain("unset (its value is set under the old name)");
    expect(errors[2]?.fix).toBe(
      'keep it with `encore: { secrets: { "STRIPE_SECRET_KEY": "StripeSecretKey" } }` in defineService',
    );
  });

  it("fails a changed eviction policy of a locked cluster, and passes a cluster now declared elsewhere (STA-2935)", () => {
    const strict: EncoreResource = {
      kind: "cluster",
      subject: "cache",
      name: "academorix-strict",
      adopted: true,
      evictionPolicy: "noeviction",
    };
    const asCache = { ...strict, evictionPolicy: "allkeys-lru" };
    const errors = checkEncoreNameLock(
      shop([...LOCKED, strict]),
      shop([...LOCKED, asCache]),
      new Map(),
    );
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["identity_changed", "cluster cache"],
    ]);
    expect(errors[0]?.message).toContain("`noeviction`");
    expect(errors[0]?.message).toContain("became `allkeys-lru`");
    expect(errors[0]?.fix).toBe(
      'keep it with `encore: { cluster: { name: "academorix-strict", evictionPolicy: "noeviction" } }` in defineService',
    );
    const shared: EncoreResource = {
      kind: "cluster",
      subject: "cache",
      name: "academorix-strict",
      adopted: true,
      declared: "elsewhere",
    };
    expect(
      checkEncoreNameLock(shop([...LOCKED, strict]), shop([...LOCKED, shared]), new Map()),
    ).toEqual([]);
  });

  it("locks the pattern of a keyspace the app declares itself, and lets it move cluster (STA-2949)", () => {
    const app: EncoreResource = {
      kind: "keyspace",
      subject: "signup",
      name: "tenancy/signup/:bucket/:key/:window",
      adopted: true,
      declared: "elsewhere",
      cluster: "academorix",
    };
    const locked = [...LOCKED, app];
    const renamed = checkEncoreNameLock(
      shop(locked),
      shop([...LOCKED, { ...app, name: "tenancy/sign-up/:bucket/:key/:window" }]),
      new Map(),
    );
    expect(renamed.map((error) => [error.code, error.subject])).toEqual([
      ["identity_changed", "keyspace signup"],
    ]);
    expect(renamed[0]?.fix).toBe(
      'keep it with `encore: { keyspaces: { "signup": { name: "tenancy/signup/:bucket/:key/:window", cluster: "academorix", declared: "elsewhere" } } }` in defineService',
    );
    const moved = checkEncoreNameLock(
      shop(locked),
      shop([...LOCKED, { ...app, cluster: "academorix-strict" }]),
      new Map(),
    );
    expect(moved).toEqual([]);
  });

  it("fails a changed database name, with a fix that adopts the locked one", () => {
    const errors = checkEncoreNameLock(
      shop(LOCKED),
      shop(changed("database database", { name: "shop" })),
      new Map(),
    );
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["identity_changed", "database database"],
    ]);
    expect(errors[0]?.message).toContain("`orders` became `shop`");
    expect(errors[0]?.fix).toContain('`encore: { database: "orders" }`');
    expect(errors[0]?.fix).toContain('@Renamed("orders") to ShopModule');
  });

  it("accepts the change with @Renamed(<the locked name>) on the class", () => {
    const next = shop(changed("database database", { name: "shop" }));
    expect(checkEncoreNameLock(shop(LOCKED), next, new Map([["ShopModule", "orders"]]))).toEqual(
      [],
    );
    // A @Renamed naming something else does not.
    expect(checkEncoreNameLock(shop(LOCKED), next, new Map([["ShopModule", "shop"]]))).toHaveLength(
      1,
    );
  });

  it("fails a classless CronJob's change with the adopt fix only", () => {
    const errors = checkEncoreNameLock(
      shop(LOCKED),
      shop(changed("cron scheduler-schedules", { name: "scheduler-schedules" })),
      new Map(),
    );
    expect(errors[0]?.fix).toBe(
      'keep it with `encore: { crons: { "scheduler-schedules": "orders-schedules" } }` in defineService',
    );
  });

  it("pairs a resource whose subject changed by its class: a renamed event keeps no topic silently", () => {
    const next = shop(
      changed("topic shop.order.paid.v1", {
        subject: "shop.order.settled.v1",
        name: "shop-event-shop-order-settled-v1",
      }),
    );
    expect(
      checkEncoreNameLock(shop(LOCKED), next, new Map()).map((error) => error.subject),
    ).toEqual(["topic shop.order.settled.v1"]);
    // Adopting the locked name under the new subject keeps the topic.
    const adopted = shop(
      changed("topic shop.order.paid.v1", { subject: "shop.order.settled.v1", adopted: true }),
    );
    expect(checkEncoreNameLock(shop(LOCKED), adopted, new Map())).toEqual([]);
  });

  it("passes an event version bump and a removed resource", () => {
    const bumped = shop([
      ...changed("topic shop.order.paid.v1", {
        subject: "shop.order.paid.v2",
        name: "shop-event-shop-order-paid-v2",
      }).filter((row) => row.kind !== "subscription"),
      {
        kind: "subscription",
        subject: "shop.order.paid.v2",
        name: "shop-shop-order-paid-v2",
        class: "ShipOnOrderPaidListener",
      },
    ]);
    expect(checkEncoreNameLock(shop(LOCKED), bumped, new Map())).toEqual([]);
    const removed = shop(LOCKED.filter((row) => row.kind !== "cron"));
    expect(checkEncoreNameLock(shop(LOCKED), removed, new Map())).toEqual([]);
  });
});
