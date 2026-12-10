/**
 * Stackra file contract:
 * Purpose: unit tests of the Workers variant of `emitWiring` (`.stackra/gen/wiring.worker.ts`, ADR 0542 decision 5): a
 *          declared package's `/worker` and `.` candidates are listed, a `/node` candidate only when its manifest class
 *          lists `worker` in `runtimes`, a `/node` one without it and a `/testing` one never; the member's own `#node`
 *          driver follows the same rule from its `Driver(Port, { runtimes })` options; a port left with no candidate
 *          stays out; the header says `Runtime: worker`; and the engine wiring of the same IR is unchanged by any of it.
 *          A service's engine wiring, which Node runs, lists no `/worker` candidate (it imports `cloudflare:workers`),
 *          while a worker member's keeps it (STA-2877).
 *          And the `worker_driver_not_loadable` refusals: a follow-the-system default a Worker drops (`ServiceTokens` on
 *          `zitadel` would fall back to `memory`), a port the engine binds and the Worker cannot (`JsonWebKeys` on the
 *          `oidc` server driver without `runtimes`), a driver Runway's config of a Workers environment selects
 *          (`locking.driver: valkey`), a driver the config class's own default selects where a Workers environment
 *          leaves the field unset (the manifest's `configDefault`, as `PrivacyConfig.store: repository` was, STA-3791;
 *          none once every Workers environment sets the field, and a host override's default counts first), and an
 *          open choice the filter narrows to `memory`; none for a worker-safe
 *          setup, and none on the engine variant. A port of `WORKER_PORT_GAPS` says so with the reason, the tracking
 *          issue and the table's fix: `KeyProvider` runs on Workers on its `secret` driver only, `KmsClient` is not
 *          available there in this release; any other port keeps the generic fix. A service on @stackra/outbox gens on
 *          Workers once `EventPublisher` has its config selector (`outbox.publisher`): the Workers wiring lists the
 *          `broker` driver with the selector and no refusal; the outbox manifest without it still refuses the narrowed
 *          choice in a service with no queue, while one that declares @stackra/queue follows the system default
 *          `broker` on both runtimes and refuses nothing (STA-3273); a Workers environment that selects the Node-only
 *          `inbox` driver is refused (STA-3846).
 *          Named `emit-wiring-worker.function.test.ts`, not `*.worker.test.ts`: it is a Node test of gen, and the
 *          unit tier excludes the `.worker` infix (that tier runs on workerd), so under that name CI never ran it.
 * Boundary: test only; the billing IR fixture with a hand-written locking manifest. A port is reached through a
 *           service of the member that injects it (`injecting`), as the KeyProvider and KmsClient cases need.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5); ADR 0294 (decision 26); STA-3791.
 */
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { WORKER_PORT_GAPS } from "#core/constants/worker-port-gaps.constant";
import { emitWiring } from "#core/functions/emit-wiring.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { ShapeIR } from "#core/types/shape-ir.type";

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

  it("keeps a package's /worker driver out of a service's engine wiring (STA-2877)", () => {
    const engine = emitWiring(IR);
    expect(engine).not.toContain("DurableObjectLockDriver");
    expect(engine).not.toContain('import("@stackra/locking/worker")');
    // The Node drivers stay, and the Workers wiring of the same service still lists the Workers one.
    expect(engine).toContain(
      '        "postgres": () => import("@stackra/locking/node").then((m) => m.PostgresLockDriver),',
    );
    expect(emitWiring(IR, "worker")).toContain("DurableObjectLockDriver");
    // A worker member runs its engine wiring on workerd, so it keeps the candidate.
    expect(emitWiring({ ...IR, layout: "worker" })).toContain("DurableObjectLockDriver");
  });

  it("keeps a member's own node driver only when it lists worker in its runtimes", () => {
    expect(emitWiring(own(), "worker")).not.toContain("PostgresLedgerDriver");
    expect(emitWiring(own(["node", "worker"]), "worker")).toContain("PostgresLedgerDriver");
    expect(emitWiring(own())).toContain("PostgresLedgerDriver");
  });
});

/**
 * `ir` with a service of its own that injects `port`, so the wiring reaches the port's driver table. A port no class
 * injects (and no boot service, follow-the-system default or encrypted field reaches) is never linked, so it is never
 * refused either: the `KeyProvider` and `KmsClient` cases need this to be reached at all.
 */
function injecting(ir: MemberIR, port: { readonly name: string; readonly from: string }): MemberIR {
  return {
    ...ir,
    classes: [
      ...ir.classes,
      {
        name: `${port.name}User`,
        kind: "service",
        module: "billing",
        file: `src/node/services/${port.name.toLowerCase()}-user.service.ts`,
        importPath: `#node/services/${port.name.toLowerCase()}-user.service`,
        options: {},
        deps: [{ class: port }],
        facets: [],
        methods: [],
        refusals: [],
        statics: {},
        traits: [],
      },
    ],
  };
}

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

/** The locking IR whose `LockingConfig.driver` defaults to `driver`, as its manifest records it. */
function defaulting(driver: string, values?: MemberIR["runwayConfig"]): MemberIR {
  const locking: MemberIR["dependencies"][number] = {
    ...LOCKING,
    manifest: {
      ...LOCKING.manifest,
      drivers: (LOCKING.manifest.drivers ?? []).map((table) => ({
        ...table,
        configDefault: driver,
      })),
    },
  };
  return {
    ...BILLING_IR,
    dependencies: [...BILLING_IR.dependencies, locking],
    workers: WORKER_NOTES_IR.workers,
    ...(values === undefined ? {} : { runwayConfig: values }),
  };
}

/** A host override of the package's `LockingConfig` whose `driver` initializer is `driver`. */
function overriding(ir: MemberIR, driver: string): MemberIR {
  return {
    ...ir,
    classes: [
      ...ir.classes,
      {
        name: "LockingConfig",
        kind: "config",
        module: "billing",
        file: "src/config/locking.config.ts",
        importPath: "#config/locking.config",
        base: { name: "LockingConfig", from: "@stackra/locking", own: false },
        options: {},
        deps: [],
        facets: [],
        methods: [],
        refusals: [],
        statics: {},
        traits: [],
      },
    ],
    shapes: [
      ...ir.shapes,
      {
        name: "LockingConfig",
        kind: "config",
        module: "billing",
        file: "src/config/locking.config.ts",
        importPath: "#config/locking.config",
        base: { kind: "package", name: "LockingConfig", from: "@stackra/locking" },
        fields: [
          {
            name: "driver",
            optional: false,
            nullable: false,
            type: { kind: "driver_name", port: "LockDriver" },
            rules: [],
            default: { value: driver, code: JSON.stringify(driver), imports: [] },
          },
        ],
        relations: [],
      } as unknown as ShapeIR,
    ],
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
    // the service injects KeyProvider (in an app it is reached through the field cipher of an encrypted model)
    const refusals = refusalsOf(
      injecting(
        { ...IR, dependencies: [...IR.dependencies, keys] },
        { name: "KeyProvider", from: "@stackra/contracts" },
      ),
    );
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
    // the service injects KmsClient (in an app it is reached through the `kms` signer of @stackra/config)
    const refusals = refusalsOf(
      injecting(
        { ...IR, dependencies: [...IR.dependencies, kms] },
        { name: "KmsClient", from: "@stackra/config/contracts" },
      ),
    );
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

  describe("a config class's own default (STA-3791)", () => {
    it("refuses a default naming a /node driver that does not list worker, when no Workers environment sets it", () => {
      const refusals = refusalsOf(defaulting("valkey"));
      expect(refusals).toEqual([
        expect.objectContaining({
          code: "worker_driver_not_loadable",
          file: "runway.yaml",
          subject: "locking.LockDriver",
        }),
      ]);
      expect(refusals[0]?.message).toContain("`valkey` (@stackra/locking/node)");
      expect(refusals[0]?.message).toContain("defaults to");
      expect(refusals[0]?.message).toContain("`locking.driver`");
      expect(refusals[0]?.message).toContain(
        "Workers environments production, staging of runway.yaml",
      );
      expect(refusals[0]?.message).toContain("refuse the port at its first call on Cloudflare");
      // the fix names the field to set and the drivers a Worker loads, before the generic advice
      expect(refusals[0]?.fix).toContain("set `locking.driver` to a driver a Worker loads");
      expect(refusals[0]?.fix).toContain("`durable_object`");
      expect(refusals[0]?.fix).not.toContain("`valkey`");
      expect(refusals[0]?.fix).toContain("a web-standard driver declares");
      // the engine variant never refuses, and the printed Workers wiring is unchanged by the check
      const engine: GenError[] = [];
      emitWiring(defaulting("valkey"), "engine", engine);
      expect(engine).toEqual([]);
      expect(emitWiring(defaulting("valkey"), "worker", [])).toBe(
        emitWiring(defaulting("memory"), "worker"),
      );
    });

    it("refuses when one Workers environment leaves the field to the default", () => {
      const refusals = refusalsOf(
        defaulting("valkey", { staging: { locking: { driver: "durable_object" } } }),
      );
      expect(refusals).toEqual([
        expect.objectContaining({
          code: "worker_driver_not_loadable",
          subject: "locking.LockDriver",
        }),
      ]);
      expect(refusals[0]?.message).toContain(
        "the Workers environment production of runway.yaml leaves unset",
      );
      expect(refusals[0]?.message).toContain("defaults to `valkey`");
    });

    it("refuses nothing when every Workers environment sets the field, or the default is worker-safe", () => {
      const everywhere = { locking: { driver: "durable_object" } };
      expect(
        refusalsOf(defaulting("valkey", { production: everywhere, staging: everywhere })),
      ).toEqual([]);
      expect(refusalsOf(defaulting("postgres"))).toEqual([]);
      expect(refusalsOf(defaulting("memory"))).toEqual([]);
    });

    it("takes a host override's default ahead of the package's", () => {
      expect(refusalsOf(overriding(defaulting("valkey"), "durable_object"))).toEqual([]);
      const refusals = refusalsOf(overriding(defaulting("memory"), "valkey"));
      expect(refusals).toEqual([
        expect.objectContaining({
          code: "worker_driver_not_loadable",
          subject: "locking.LockDriver",
        }),
      ]);
      expect(refusals[0]?.message).toContain("defaults to `valkey`");
    });
  });
});

/**
 * The outbox's manifest as a service reaches it: the `EventPublisher` table (`broker` isomorphic, `inbox` Node only),
 * selected by `outbox.publisher` when `selectedBy` is given (STA-3846), and the relay that injects the port, which the
 * generated boot resolves for any service declaring @stackra/outbox.
 */
const outbox = (selectedBy?: string): MemberIR["dependencies"][number] =>
  ({
    package: "@stackra/outbox",
    manifest: {
      member: "outbox",
      package: "@stackra/outbox",
      version: "0.1.0",
      drivers: [
        {
          port: "EventPublisher",
          key: "outbox.EventPublisher",
          candidates: ["broker", "inbox"],
          classes: {
            broker: { class: "BrokerEventPublisherDriver", from: "@stackra/outbox" },
            inbox: { class: "InboxEventPublisherDriver", from: "@stackra/outbox/node" },
          },
          ...(selectedBy === undefined
            ? {}
            : { selectedBy, config: { class: "OutboxConfig", from: "@stackra/outbox" } }),
        },
      ],
      services: [
        {
          class: "OutboxRelayService",
          from: "@stackra/outbox/node",
          deps: [{ class: { name: "EventPublisher", from: "@stackra/outbox/contracts" } }],
        },
      ],
    },
  }) as unknown as MemberIR["dependencies"][number];

/** The billing IR (which declares @stackra/outbox) sent to Workers, with `values` as each environment's `outbox` config. */
function onOutbox(selectedBy?: string, values?: Readonly<Record<string, unknown>>): MemberIR {
  return {
    ...BILLING_IR,
    dependencies: [...BILLING_IR.dependencies, outbox(selectedBy)],
    workers: WORKER_NOTES_IR.workers,
    ...(values === undefined
      ? {}
      : { runwayConfig: { production: { outbox: values }, staging: { outbox: values } } }),
  };
}

describe("emitWiring (worker variant) on @stackra/outbox's EventPublisher (STA-3846)", () => {
  it("lists the broker driver under the outbox.publisher selector and refuses nothing", () => {
    const ir = onOutbox("config:outbox.publisher");
    expect(refusalsOf(ir)).toEqual([]);
    const worker = emitWiring(ir, "worker");
    expect(worker).toContain('      key: "outbox.EventPublisher",');
    expect(worker).toContain('      selectedBy: "config:outbox.publisher",');
    expect(worker).toContain(
      '        "broker": () => import("@stackra/outbox").then((m) => m.BrokerEventPublisherDriver),',
    );
    expect(worker).not.toContain("InboxEventPublisherDriver");
    // The Workers preset's own value selects the same driver, so it gens clean too.
    expect(refusalsOf(onOutbox("config:outbox.publisher", { publisher: "broker" }))).toEqual([]);
  });

  it("keeps both drivers under the selector on the engine", () => {
    const engine = emitWiring(onOutbox("config:outbox.publisher"));
    expect(engine).toContain('      selectedBy: "config:outbox.publisher",');
    expect(engine).toContain("BrokerEventPublisherDriver");
    expect(engine).toContain("InboxEventPublisherDriver");
  });

  it("follows the system default broker without the selector when the service declares the queue", () => {
    // Billing declares @stackra/queue, so the outbox's relay publishes through the queue's broker by default
    // (`systemDriverDefaults`, STA-3273): the engine and the Worker bind the same driver, and nothing is narrowed.
    expect(refusalsOf(onOutbox())).toEqual([]);
  });

  it("refuses the narrowed choice of a manifest without the selector in a service with no queue", () => {
    const ir = onOutbox();
    const refusals = refusalsOf({
      ...ir,
      packages: (ir.packages ?? []).filter((name) => name !== "@stackra/queue"),
    });
    expect(refusals).toEqual([
      expect.objectContaining({
        code: "worker_driver_not_loadable",
        subject: "outbox.EventPublisher",
      }),
    ]);
    expect(refusals[0]?.message).toContain("`inbox` (@stackra/outbox/node)");
    expect(refusals[0]?.message).toContain("take `broker` instead");
  });

  it("refuses a Workers environment that selects the Node-only inbox driver", () => {
    const refusals = refusalsOf(onOutbox("config:outbox.publisher", { publisher: "inbox" }));
    expect(refusals).toEqual([
      expect.objectContaining({
        code: "worker_driver_not_loadable",
        subject: "outbox.EventPublisher",
      }),
    ]);
    expect(refusals[0]?.message).toContain("`inbox` (@stackra/outbox/node)");
    expect(refusals[0]?.message).toContain("config of a Workers environment");
  });
});
