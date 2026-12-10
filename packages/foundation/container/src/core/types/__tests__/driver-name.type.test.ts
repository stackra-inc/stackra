/**
 * Stackra file contract:
 * Purpose: type tests of `DriverName<Port>`, `DriverRegistry`, `MemberDriverRegistry` and `PortRegistry`: the names gen registers per port key type a config
 *          field, a port with a `~key` brand or a `PortRegistry` class takes its own names only, a member's added
 *          names join its package's names under the same key, and a misspelt name is refused.
 * Boundary: test only; the registry augmentation below stands in for the one gen writes into `#stackra/wiring`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decisions 4
 *                     and 19); ADR 0541 (amendment of 2026-12-09: a member's own driver of a package port).
 */
import { Port } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import type { DriverName } from "#core/types/driver-name.type";

declare module "#core/types/driver-registry.type" {
  interface DriverRegistry {
    "demo.Ledger": "postgres" | "memory";
    "demo.Cache": "redis";
    "demo.Store": "s3" | "disk";
    "demo.TwinA": "a";
    "demo.TwinB": "b";
    // a package's closed stand-in (`tenancy.TenantTokens`), which a member cannot redeclare with other names (TS2717)
    "demo.Tokens": "memory" | "postgres";
    "demo.Shelf": "disk";
  }
}

// What a member's generated wiring adds to another package's port under the same key (ADR 0541, 2026-12-09).
declare module "#core/types/member-driver-registry.type" {
  interface MemberDriverRegistry {
    "demo.Tokens": "records";
    "demo.Shelf": "shelf_records";
  }
}

declare module "#core/types/port-registry.type" {
  interface PortRegistry {
    "demo.Store": typeof Store;
    "demo.TwinA": typeof TwinA;
    "demo.TwinB": typeof TwinB;
    "demo.Shelf": typeof Shelf;
  }
}

abstract class Ledger extends Port {
  declare readonly "~key": "demo.Ledger";

  abstract balance(): number;
}

abstract class Cache extends Port {}

abstract class Store extends Port {
  abstract put(key: string): void;
}

abstract class Tokens extends Port {
  declare readonly "~key": "demo.Tokens";

  abstract find(hash: string): string | undefined;
}

abstract class Shelf extends Port {
  abstract shelve(item: string): void;
}

abstract class TwinA extends Port {
  abstract twin(): void;
}

abstract class TwinB extends Port {
  abstract twin(): void;
}

describe("DriverName", () => {
  it("takes the names registered under a keyed port's key", () => {
    expectTypeOf<DriverName<Ledger>>().toEqualTypeOf<"postgres" | "memory">();
    const ledger: DriverName<Ledger> = "memory";
    // @ts-expect-error -- redis is another port's driver
    const other: DriverName<Ledger> = "redis";
    expect([ledger, other]).toEqual(["memory", "redis"]);
  });

  it("takes every registered name for a port without a key, and still refuses a misspelling", () => {
    const cache: DriverName<Cache> = "redis";
    // @ts-expect-error -- not a registered driver name
    const misspelt: DriverName<Cache> = "memroy";
    expect([cache, misspelt]).toEqual(["redis", "memroy"]);
  });

  it("narrows an unbranded port registered in PortRegistry to its own names, by its class", () => {
    expectTypeOf<DriverName<Store>>().toEqualTypeOf<"s3" | "disk">();
    const store: DriverName<Store> = "s3";
    // @ts-expect-error -- redis is another port's driver
    const other: DriverName<Store> = "redis";
    // @ts-expect-error -- a misspelling
    const misspelt: DriverName<Store> = "dsik";
    expect([store, other, misspelt]).toEqual(["s3", "redis", "dsik"]);
  });

  it("widens to every registered name for a port nobody registered", () => {
    // Assignment, not equality: the container's own generated wiring (`system`, STA-1605) is in the program only
    // after `stackra gen`.
    // Every name of both registries is accepted, a member's added names (`records`, `shelf_records`) included.
    const every: DriverName<Cache>[] = [
      "postgres",
      "memory",
      "redis",
      "s3",
      "disk",
      "a",
      "b",
      "records",
      "shelf_records",
    ];
    // @ts-expect-error -- a name neither registry has
    const unknown: DriverName<Cache> = "nowhere";
    expect([...every, unknown]).toHaveLength(10);
  });

  it("takes the union of two structurally identical unbranded ports, never a wrong one", () => {
    expectTypeOf<DriverName<TwinA>>().toEqualTypeOf<"a" | "b">();
    expectTypeOf<DriverName<TwinB>>().toEqualTypeOf<"a" | "b">();
  });

  it("joins a member's added names to a branded package port's names, and still refuses a misspelling (STA-4009)", () => {
    expectTypeOf<DriverName<Tokens>>().toEqualTypeOf<"memory" | "postgres" | "records">();
    const product: DriverName<Tokens> = "records";
    const shipped: DriverName<Tokens> = "postgres";
    // @ts-expect-error -- a misspelling of the member's own driver
    const misspelt: DriverName<Tokens> = "recrods";
    expect([product, shipped, misspelt]).toEqual(["records", "postgres", "recrods"]);
  });

  it("joins a member's added names to an unbranded port found by its class (STA-4009)", () => {
    expectTypeOf<DriverName<Shelf>>().toEqualTypeOf<"disk" | "shelf_records">();
    // @ts-expect-error -- another port's driver
    const other: DriverName<Shelf> = "s3";
    expect(other).toBe("s3");
  });
});
