/**
 * Stackra file contract:
 * Purpose: unit tests of `workersRuntimeDependencies` (STA-3765): the Workers preset selects the Durable Object lock
 *          and cache drivers, so a Workers app's services need `@stackra/locking` and `@stackra/cache` (the packages
 *          of `LockObject` and `CacheObject`), as `catalog:stackra`; realtime, which the preset does not select, is
 *          left out; and every package named is the module of a class in gen's Durable Object table.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 4 and 5); STA-3765.
 */
import { WORKER_DURABLE_OBJECT_CLASSES } from "@stackra/gen";
import { describe, expect, it } from "@stackra/testing";

import { workersRuntimeDependencies } from "#node/create/functions/workers-runtime-dependencies.function";

describe("workersRuntimeDependencies", () => {
  it("names the packages of the Durable Object classes the Workers preset selects", () => {
    expect(workersRuntimeDependencies()).toEqual({
      "@stackra/cache": "catalog:stackra",
      "@stackra/locking": "catalog:stackra",
    });
  });

  it("names only packages whose ./worker module gen exports a Durable Object class from", () => {
    const modules = new Set(WORKER_DURABLE_OBJECT_CLASSES.map((row) => row.from));
    for (const name of Object.keys(workersRuntimeDependencies()))
      expect(modules.has(`${name}/worker`)).toBe(true);
  });
});
