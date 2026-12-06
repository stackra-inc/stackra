/**
 * Stackra file contract:
 * Purpose: unit tests of `workerConfigValues`, `workerDurableObjectsOf` and `workerResourceBindingsOf`: values are read
 *          from the Workers environments only, in their order, through the longest config key (a dotted key such as
 *          `actions.stores`); a Durable Object class is listed when a Workers environment selects its driver, with the
 *          binding its config field names or the fallback; the Hyperdrive row needs a database; nothing without a
 *          Workers target.
 * Boundary: test only; hand-built IRs over the commerce fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2, 4 and 5).
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import { workerDurableObjectsOf } from "#core/functions/worker-durable-objects-of.function";
import { workerResourceBindingsOf } from "#core/functions/worker-resource-bindings-of.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** A Workers target for staging and production. */
const WORKERS: NonNullable<MemberIR["workers"]> = {
  environments: ["production", "staging"],
  cronMode: "tick",
  secretsStore: {},
  version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
  probes: { health: "/healthz", ready: "/readyz" },
};

/** The commerce service with `runwayConfig` and, unless `workers` is false, the Workers target. */
function irOf(runwayConfig: MemberIR["runwayConfig"], workers = true): MemberIR {
  return {
    ...COMMERCE_IR,
    ...(runwayConfig === undefined ? {} : { runwayConfig }),
    ...(workers ? { workers: WORKERS } : {}),
  };
}

describe(workerConfigValues, () => {
  it("reads the Workers environments only, through the longest config key", () => {
    const ir = irOf({
      production: {
        "actions.stores": { idempotency: "postgres" },
        database: { driver: "hyperdrive" },
      },
      staging: { database: { driver: "hyperdrive", hyperdrive: { binding: "DB" } } },
      dev: { database: { driver: "postgres" } },
    });
    expect(workerConfigValues(ir, "database.driver")).toEqual(["hyperdrive", "hyperdrive"]);
    expect(workerConfigValues(ir, "database.hyperdrive.binding")).toEqual(["DB"]);
    expect(workerConfigValues(ir, "actions.stores.idempotency")).toEqual(["postgres"]);
    expect(workerConfigValues(ir, "cache.driver")).toEqual([]);
  });

  it("reads nothing without a Workers target", () => {
    expect(
      workerConfigValues(
        irOf({ production: { database: { driver: "hyperdrive" } } }, false),
        "database.driver",
      ),
    ).toEqual([]);
  });
});

describe(workerDurableObjectsOf, () => {
  it("lists the classes a Workers environment selects, with their bindings", () => {
    const ir = irOf({
      production: {
        locking: { driver: "durable_object", durableObject: { binding: "LOCK_SHARDS" } },
        realtime: { driver: "durable_object" },
      },
      staging: { cache: { driver: "memory" } },
    });
    expect(workerDurableObjectsOf(ir)).toEqual([
      { binding: "LOCK_SHARDS", className: "LockObject", from: "@stackra/locking/worker" },
      {
        binding: "REALTIME_ROOMS",
        className: "RealtimeRoomObject",
        from: "@stackra/realtime/worker",
      },
    ]);
  });

  it("lists none without a Workers target or a selection", () => {
    expect(
      workerDurableObjectsOf(
        irOf({ production: { locking: { driver: "durable_object" } } }, false),
      ),
    ).toEqual([]);
    expect(
      workerDurableObjectsOf(irOf({ production: { locking: { driver: "postgres" } } })),
    ).toEqual([]);
  });
});

describe(workerResourceBindingsOf, () => {
  it("lists the selected bindings, the database only for a service with one", () => {
    const runway: MemberIR["runwayConfig"] = {
      production: {
        database: { driver: "hyperdrive" },
        filesystem: { disk: "r2", r2: { binding: "UPLOADS" } },
        cache: { driver: "workers" },
      },
    };
    const withDatabase = { ...irOf(runway), packages: ["@stackra/database"] };
    expect(
      workerResourceBindingsOf(withDatabase).map(({ row, binding }) => [row.facts, binding]),
    ).toEqual([
      ["database", "HYPERDRIVE"],
      ["buckets", "UPLOADS"],
      ["kv", "CACHE"],
    ]);
    const without: MemberIR = { ...irOf(runway), packages: [], dependencies: [], classes: [] };
    expect(workerResourceBindingsOf(without).map(({ row }) => row.facts)).toEqual([
      "buckets",
      "kv",
    ]);
  });
});
