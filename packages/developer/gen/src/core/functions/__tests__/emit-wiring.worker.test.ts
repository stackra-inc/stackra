/**
 * Stackra file contract:
 * Purpose: unit tests of the Workers variant of `emitWiring` (`.stackra/gen/wiring.worker.ts`, ADR 0542 decision 5): a
 *          declared package's `/worker` and `.` candidates are listed, a `/node` candidate only when its manifest class
 *          lists `worker` in `runtimes`, a `/node` one without it and a `/testing` one never; the member's own `#node`
 *          driver follows the same rule from its `Driver(Port, { runtimes })` options; a port left with no candidate
 *          stays out; the header says `Runtime: worker`; and the engine wiring of the same IR is unchanged by any of it.
 * Boundary: test only; the billing IR fixture with a hand-written locking manifest.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5); ADR 0294 (decision 26).
 */
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { emitWiring } from "#core/functions/emit-wiring.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** The locking package's manifest: memory, Postgres (worker-safe), Valkey (node only), Durable Object, a test fake. */
const LOCKING: MemberIR["dependencies"][number] = {
  package: "@stackra/locking",
  manifest: {
    member: "locking",
    package: "@stackra/locking",
    version: "0.1.0",
    drivers: [
      {
        port: "LockDriver",
        key: "locking.LockDriver",
        candidates: ["memory", "postgres", "valkey", "durable_object", "fake"],
        selectedBy: "config:locking.driver",
        classes: {
          memory: { class: "MemoryLockDriver", from: "@stackra/locking" },
          postgres: {
            class: "PostgresLockDriver",
            from: "@stackra/locking/node",
            deps: [{ class: { name: "Database", from: "@stackra/database" } }],
            runtimes: ["node", "worker"],
          },
          valkey: { class: "ValkeyLockDriver", from: "@stackra/locking/node" },
          durable_object: { class: "DurableObjectLockDriver", from: "@stackra/locking/worker" },
          fake: { class: "FakeLockDriver", from: "@stackra/locking/testing" },
        },
        config: { class: "LockingConfig", from: "@stackra/locking" },
      },
    ],
  },
};

const IR: MemberIR = { ...BILLING_IR, dependencies: [...BILLING_IR.dependencies, LOCKING] };

/** The billing IR with its own `#node` ledger driver, declaring `runtimes` when given. */
function own(runtimes?: readonly string[]): MemberIR {
  return {
    ...IR,
    classes: [
      ...IR.classes,
      {
        name: "PostgresLedgerDriver",
        kind: "driver",
        module: "billing",
        file: "src/node/drivers/postgres-ledger.driver.ts",
        importPath: "#node/drivers/postgres-ledger.driver",
        options: runtimes === undefined ? {} : { runtimes },
        partner: { name: "Ledger", from: "#contracts/ports/ledger.port" },
        deps: [],
        facets: [],
        methods: [],
        refusals: [],
        statics: {},
        traits: [],
      },
    ],
  };
}

describe("emitWiring (worker variant)", () => {
  const worker = emitWiring(IR, "worker");

  it("lists the worker-loadable candidates only", () => {
    expect(worker).toContain(
      '        "memory": () => import("@stackra/locking").then((m) => m.MemoryLockDriver),',
    );
    expect(worker).toContain(
      '        "postgres": () => import("@stackra/locking/node").then((m) => m.PostgresLockDriver),',
    );
    expect(worker).toContain(
      '        "durable_object": () => import("@stackra/locking/worker").then((m) => m.DurableObjectLockDriver),',
    );
    expect(worker).not.toContain("ValkeyLockDriver");
    expect(worker).not.toContain("FakeLockDriver");
    expect(worker).toContain('      selectedBy: "config:locking.driver",');
    expect(worker).toContain(" * Runtime: worker");
  });

  it("leaves the engine wiring as it was", () => {
    const engine = emitWiring(IR);
    expect(emitWiring(IR, "engine")).toBe(engine);
    expect(engine).toContain("ValkeyLockDriver");
    expect(engine).toContain(" * Runtime: isomorphic");
    expect(engine).not.toContain("Workers container wiring");
  });

  it("keeps a member's own node driver only when it lists worker in its runtimes", () => {
    expect(emitWiring(own(), "worker")).not.toContain("PostgresLedgerDriver");
    expect(emitWiring(own(["node", "worker"]), "worker")).toContain("PostgresLedgerDriver");
    expect(emitWiring(own())).toContain("PostgresLedgerDriver");
  });
});
