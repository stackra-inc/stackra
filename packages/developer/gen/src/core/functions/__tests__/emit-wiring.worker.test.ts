/**
 * Stackra file contract:
 * Purpose: unit tests of the Workers variant of `emitWiring` (`.stackra/gen/wiring.worker.ts`, ADR 0542 decision 5): a
 *          declared package's `/worker` and `.` candidates are listed, a `/node` candidate only when its manifest class
 *          lists `worker` in `runtimes`, a `/node` one without it and a `/testing` one never; the member's own `#node`
 *          driver follows the same rule from its `Driver(Port, { runtimes })` options; a port left with no candidate
 *          stays out; the header says `Runtime: worker`; and the engine wiring of the same IR is unchanged by any of it.
 *          And the `worker_driver_not_loadable` refusals: a follow-the-system default a Worker drops (`ServiceTokens` on
 *          `zitadel` would fall back to `memory`), a port the engine binds and the Worker cannot (`JsonWebKeys` on the
 *          `oidc` server driver without `runtimes`), a driver Runway's config of a Workers environment selects
 *          (`locking.driver: valkey`), and an open choice the filter narrows to `memory`; none for a worker-safe
 *          setup, and none on the engine variant. A port of `WORKER_PORT_GAPS` says so with the reason, the tracking
 *          issue and the table's fix: `KeyProvider` runs on Workers on its `secret` driver only, `KmsClient` is not
 *          available there in this release; any other port keeps the generic fix.
 * Boundary: test only; the billing IR fixture with a hand-written locking manifest.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5); ADR 0294 (decision 26).
 */
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { WORKER_PORT_GAPS } from "#core/constants/worker-port-gaps.constant";
import { emitWiring } from "#core/functions/emit-wiring.function";
import type { GenError } from "#core/types/gen-error.type";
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

/** A declared package whose manifest holds one driver table, for the refusal cases. */
function dependency(
  pkg: string,
  member: string,
  table: Readonly<Record<string, unknown>>,
): MemberIR["dependencies"][number] {
  return {
    package: pkg,
    manifest: { member, package: pkg, version: "0.1.0", drivers: [table] },
  } as unknown as MemberIR["dependencies"][number];
}

/** The refusals the Workers variant of `ir` reports. */
function refusalsOf(ir: MemberIR): GenError[] {
  const refusals: GenError[] = [];
  emitWiring(ir, "worker", refusals);
  return refusals;
}

/** Identity's `ServiceTokens` table: `memory`, and the `zitadel` driver on `node:crypto`, not worker-safe. */
const IDENTITY = dependency("@stackra/identity", "identity", {
  port: "ServiceTokens",
  key: "identity.ServiceTokens",
  candidates: ["memory", "zitadel"],
  classes: {
    memory: { class: "MemoryServiceTokensDriver", from: "@stackra/identity" },
    zitadel: { class: "ZitadelServiceTokensDriver", from: "@stackra/identity/node" },
  },
});

/** App's `JsonWebKeys` table with its one `oidc` server driver, worker-safe when `runtimes` says so. */
const app = (runtimes?: readonly string[]): MemberIR["dependencies"][number] =>
  dependency("@stackra/app", "app", {
    port: "JsonWebKeys",
    key: "app.JsonWebKeys",
    candidates: ["oidc"],
    classes: {
      oidc: {
        class: "OidcJsonWebKeysDriver",
        from: "@stackra/app/server",
        ...(runtimes === undefined ? {} : { runtimes }),
      },
    },
  });

/** The locking IR sent to Workers, its production config selecting `production` and its staging one Durable Objects. */
function configured(production: string): MemberIR {
  return {
    ...IR,
    workers: WORKER_NOTES_IR.workers,
    runwayConfig: {
      production: { locking: { driver: production } },
      staging: { locking: { driver: "durable_object" } },
    },
  };
}

describe("emitWiring (worker variant) refusals", () => {
  it("refuses a follow-the-system default a Worker cannot load, naming what it would take instead", () => {
    const ir: MemberIR = {
      ...IR,
      packages: [...(IR.packages ?? []), "@stackra/identity"],
      dependencies: [...IR.dependencies, IDENTITY],
    };
    const refusals = refusalsOf(ir);
    expect(refusals).toEqual([
      expect.objectContaining({
        code: "worker_driver_not_loadable",
        file: "runway.yaml",
        subject: "identity.ServiceTokens",
      }),
    ]);
    expect(refusals[0]?.message).toContain("`zitadel` (@stackra/identity/node)");
    expect(refusals[0]?.message).toContain("by default");
    expect(refusals[0]?.message).toContain("take `memory` instead");
    expect(refusals[0]?.severity).toBeUndefined();
    // The printed wiring is the same with or without the list, and the engine variant never refuses.
    expect(emitWiring(ir, "worker")).toBe(emitWiring(ir, "worker", []));
    const engine: GenError[] = [];
    emitWiring(ir, "engine", engine);
    expect(engine).toEqual([]);
  });

  it("refuses a port the engine binds and the Worker would leave unbound", () => {
    const refusals = refusalsOf({ ...IR, dependencies: [...IR.dependencies, app()] });
    expect(refusals).toEqual([
      expect.objectContaining({ code: "worker_driver_not_loadable", subject: "app.JsonWebKeys" }),
    ]);
    expect(refusals[0]?.message).toContain("`oidc` (@stackra/app/server)");
    expect(refusals[0]?.message).toContain("leave the port unbound");
  });

  it("says KeyProvider runs on Workers on its secret driver only, why, and what to do instead (STA-3671)", () => {
    // a tenancy manifest from before the secret driver: no KeyProvider driver a Worker loads
    const keys = dependency("@stackra/tenancy", "tenancy", {
      port: "KeyProvider",
      key: "contracts.KeyProvider",
      candidates: ["ephemeral", "kms"],
      classes: {
        ephemeral: { class: "EphemeralKeyProviderDriver", from: "@stackra/tenancy/node" },
        kms: { class: "KmsKeyProviderDriver", from: "@stackra/tenancy/node" },
      },
    });
    const refusals = refusalsOf({ ...IR, dependencies: [...IR.dependencies, keys] });
    expect(refusals).toEqual([
      expect.objectContaining({
        code: "worker_driver_not_loadable",
        subject: "contracts.KeyProvider",
      }),
    ]);
    expect(refusals[0]?.message).toContain("leave the port unbound");
    expect(refusals[0]?.message).toContain(
      "On Cloudflare Workers KeyProvider runs on its `secret` driver only: its `kms` driver",
    );
    expect(refusals[0]?.message).toContain("(STA-3671)");
    expect(refusals[0]?.fix).toBe(WORKER_PORT_GAPS["KeyProvider"]?.fix);
    expect(refusals[0]?.fix).toContain("`config.tenancy.tenant_keys.driver: secret`");
    // a port with no named gap keeps the generic advice
    const generic = refusalsOf({ ...IR, dependencies: [...IR.dependencies, app()] });
    expect(generic[0]?.message).not.toContain("not available on Cloudflare Workers");
    expect(generic[0]?.fix).toContain("a web-standard driver declares");
  });

  it("says KmsClient is not available on Workers in this release and points to the secret KeyProvider", () => {
    const kms = dependency("@stackra/config", "config", {
      port: "KmsClient",
      key: "config.KmsClient",
      candidates: ["aws_sdk"],
      classes: { aws_sdk: { class: "AwsSdkKmsClientDriver", from: "@stackra/config/node" } },
    });
    const refusals = refusalsOf({ ...IR, dependencies: [...IR.dependencies, kms] });
    expect(refusals).toEqual([
      expect.objectContaining({ code: "worker_driver_not_loadable", subject: "config.KmsClient" }),
    ]);
    expect(refusals[0]?.message).toContain(
      "KmsClient is not available on Cloudflare Workers in this release: its `aws_sdk` driver signs every call with the runtime's cloud role",
    );
    expect(refusals[0]?.fix).toBe(WORKER_PORT_GAPS["KmsClient"]?.fix);
    expect(refusals[0]?.fix).toContain("the `secret` KeyProvider");
  });

  it("refuses nothing when every production driver is worker-safe", () => {
    expect(refusalsOf(IR)).toEqual([]);
    expect(
      refusalsOf({ ...IR, dependencies: [...IR.dependencies, app(["node", "worker"])] }),
    ).toEqual([]);
  });

  it("refuses a driver the config of a Workers environment selects when a Worker cannot load it", () => {
    const refusals = refusalsOf(configured("valkey"));
    expect(refusals).toEqual([
      expect.objectContaining({
        code: "worker_driver_not_loadable",
        subject: "locking.LockDriver",
      }),
    ]);
    expect(refusals[0]?.message).toContain("`valkey` (@stackra/locking/node)");
    expect(refusals[0]?.message).toContain("config of a Workers environment");
    expect(refusalsOf(configured("durable_object"))).toEqual([]);
  });

  it("refuses an open choice the Workers filter narrows to one driver without a word", () => {
    const narrowed = dependency("@stackra/locking", "locking", {
      port: "LockDriver",
      key: "locking.LockDriver",
      candidates: ["memory", "valkey"],
      classes: {
        memory: { class: "MemoryLockDriver", from: "@stackra/locking" },
        valkey: { class: "ValkeyLockDriver", from: "@stackra/locking/node" },
      },
    });
    const refusals = refusalsOf({
      ...BILLING_IR,
      dependencies: [...BILLING_IR.dependencies, narrowed],
    });
    expect(refusals).toEqual([
      expect.objectContaining({
        code: "worker_driver_not_loadable",
        subject: "locking.LockDriver",
      }),
    ]);
    expect(refusals[0]?.message).toContain("take `memory` instead");
  });
});
