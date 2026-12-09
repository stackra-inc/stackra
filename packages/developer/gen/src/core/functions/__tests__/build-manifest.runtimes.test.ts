/**
 * Stackra file contract:
 * Purpose: the round-trip test of a driver's `runtimes` (ADR 0542 decision 5): a published package's `./node` driver
 *          declared `Driver(Port, { runtimes: ["node", "worker"] })` carries `runtimes` on its manifest class, which the
 *          Workers wiring of a host reads back to keep it as a candidate; a driver that declares none carries no
 *          `runtimes` field, so every existing manifest stays byte for byte the same. The read side is
 *          `emit-wiring-worker.function.test.ts`, over a manifest class with `runtimes`.
 * Boundary: test only; the loyalty kit package IR with two hand-written drivers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5); ADR 0294 (decision 26).
 */
import { describe, expect, it } from "@stackra/testing";

import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { buildManifest } from "#core/functions/build-manifest.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A `./node` driver of the kit's `LockDriver` port, with `options`. */
function driver(name: string, stem: string, options: Record<string, unknown>): DeclaredClass {
  return {
    name,
    kind: "driver",
    module: "loyalty_kit",
    file: `src/node/drivers/${stem}-lock.driver.ts`,
    importPath: `#node/drivers/${stem}-lock.driver`,
    options,
    partner: { name: "LockDriver", from: "@stackra/locking" },
    deps: [],
    facets: [],
    methods: [],
    refusals: [],
    statics: {},
    traits: [],
  };
}

describe("buildManifest: driver runtimes", () => {
  const kit: MemberIR = {
    ...LOYALTY_KIT_IR,
    classes: [
      ...LOYALTY_KIT_IR.classes,
      driver("SharedLockDriver", "shared", { runtimes: ["node", "worker"] }),
      driver("LocalLockDriver", "local", {}),
    ],
  };
  const manifest = buildManifest(kit).manifest;
  const table = (manifest.drivers ?? []).find((entry) => entry.key === "locking.LockDriver");
  const classes = table?.["classes"] as Record<string, Record<string, unknown>> | undefined;

  it("records runtimes only on the class that declares them", () => {
    expect(classes?.["shared"]?.["runtimes"]).toEqual(["node", "worker"]);
    expect(classes?.["local"]).toBeDefined();
    expect(Object.keys(classes?.["local"] ?? {})).not.toContain("runtimes");
  });
});
