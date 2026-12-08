/**
 * Stackra file contract:
 * Purpose: unit tests of `pipelinePorts`: a service with an integration event (own or hosted) or a metered action
 *          reaches `EventOutbox`; an action that is not `Idempotency.Never` reaches `IdempotencyStore`; `offline`,
 *          `offline.cap`, `accepts` and `stepUp` reach their stores; a declared workflow reaches `WorkflowRunner`; a
 *          service with an action and `@stackra/database` reaches `UnitOfWork`; one that owns tenant rows (own or
 *          hosted) or declares `@stackra/tenancy` reaches `CallIsolation`, and `TenancyCheck` only over a placement map
 *          or a standing source that is not the memory one (STA-2807, STA-3545), never over a table a config picks
 *          (ADR 0541); an own or hosted action reaches the `AuditConfig` row, last, a service with none does not
 *          (STA-1571); a package reaches none.
 * Boundary: test only; runs on the commerce IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0263; ADR 0239; STA-2573, STA-2807; ADR 0212 (decisions 1 and
 *                     4), STA-1571; ADR 0541.
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { pipelinePorts } from "#core/functions/pipeline-ports.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The fixture's classes without its events, each action's options replaced by `options`. */
function withActions(
  options: Readonly<Record<string, unknown>>,
  ir: MemberIR = COMMERCE_IR,
): MemberIR {
  return {
    ...ir,
    classes: ir.classes
      .filter((declared) => declared.kind !== "integration_event")
      .map((declared): DeclaredClass =>
        declared.kind === "action"
          ? { ...declared, options: { key: "x.y", ...options } }
          : declared,
      ),
  };
}

const names = (ir: MemberIR): string[] => pipelinePorts(ir).map((port) => port.class.name);

/** The fixture with no event, never-idempotent actions, and each model `Model.with(BelongsToTenant)`. */
function owning(ir: MemberIR = withActions({ idempotency: "never" })): MemberIR {
  return {
    ...ir,
    classes: ir.classes.map((declared): DeclaredClass =>
      declared.kind === "model"
        ? { ...declared, traits: [...declared.traits, { name: "BelongsToTenant", args: [] }] }
        : declared,
    ),
  };
}

/** A `TenantPlacement` driver table with one candidate. */
const placement = (candidate: string, from: string) => ({
  port: "TenantPlacement",
  key: "tenancy.TenantPlacement",
  candidates: [candidate],
  classes: { [candidate]: { class: `${candidate}TenantPlacementDriver`, from } },
});

/** A hosted package manifest, cast from the parts a test sets. */
const hostedManifest = (manifest: Record<string, unknown>) =>
  ({
    member: "hosted",
    package: "@acme/hosted",
    version: "0.1.0",
    ...manifest,
  }) as unknown as MemberIR["dependencies"][number]["manifest"];

describe("pipelinePorts", () => {
  it("reaches the outbox and the idempotency store for the fixture's event and action", () => {
    expect(names(COMMERCE_IR)).toEqual(["EventOutbox", "IdempotencyStore", "AuditConfig"]);
  });

  it("reaches only the audit config for a never-idempotent action and no event", () => {
    expect(names(withActions({ idempotency: "never" }))).toEqual(["AuditConfig"]);
    expect(pipelinePorts(withActions({ idempotency: "never" }))).toEqual([
      { class: { name: "AuditConfig", from: "@stackra/actions" } },
    ]);
  });

  it("reaches the audit config for a hosted action, and nothing for a service with no action", () => {
    const none: MemberIR = {
      ...withActions({ idempotency: "never" }),
      classes: COMMERCE_IR.classes.filter(
        (declared) => declared.kind !== "action" && declared.kind !== "integration_event",
      ),
    };
    expect(names(none)).toEqual([]);
    const hosted: MemberIR = {
      ...none,
      dependencies: [
        {
          package: "@stackra/billing",
          manifest: {
            member: "billing",
            package: "@stackra/billing",
            version: "0.30.0",
            actions: [{ key: "billing.invoice.void", kind: "action" }],
          } as unknown as MemberIR["dependencies"][number]["manifest"],
        },
      ],
    };
    expect(names(hosted)).toEqual(["IdempotencyStore", "AuditConfig"]);
  });

  it("reaches the outbox for a hosted integration event, a meter or analytics", () => {
    const hosted: MemberIR = {
      ...withActions({ idempotency: "never" }),
      dependencies: [
        {
          package: "@stackra/workflow",
          manifest: {
            member: "workflow",
            package: "@stackra/workflow",
            version: "0.20.0",
            events: [{ name: "workflow.service.acked.v1", kind: "integration" }],
          } as unknown as MemberIR["dependencies"][number]["manifest"],
        },
      ],
    };
    expect(names(hosted)).toEqual(["EventOutbox", "AuditConfig"]);
    expect(names(withActions({ idempotency: "never", meter: { name: "m" } }))).toEqual([
      "EventOutbox",
      "AuditConfig",
    ]);
    expect(names(withActions({ idempotency: "never", analytics: {} }))).toEqual([
      "EventOutbox",
      "AuditConfig",
    ]);
  });

  it("reaches the offline, review and step-up stores for what an action declares", () => {
    expect(
      names(
        withActions({
          idempotency: "never",
          offline: { cap: { count: 3 } },
          accepts: {},
          stepUp: "aal2",
        }),
      ),
    ).toEqual([
      "DeviceSequenceStore",
      "OfflineCapStore",
      "ReviewItemSink",
      "StepUpCheck",
      "AuditConfig",
    ]);
    expect(names(withActions({ idempotency: "never", offline: {} }))).toEqual([
      "DeviceSequenceStore",
      "AuditConfig",
    ]);
  });

  it("reaches the workflow runner for a declared workflow", () => {
    const ir = withActions({ idempotency: "never" });
    const action = ir.classes.find((declared) => declared.kind === "action");
    if (action === undefined) throw new Error("the fixture declares an action");
    const workflow: DeclaredClass = {
      ...action,
      name: "RestockWorkflow",
      kind: "workflow",
      options: {},
    };
    expect(names(ir)).toEqual(["AuditConfig"]);
    expect(names({ ...ir, classes: [...ir.classes, workflow] })).toEqual([
      "WorkflowRunner",
      "AuditConfig",
    ]);
  });

  it("reaches the unit of work for an action in a service that declares @stackra/database (STA-2807)", () => {
    const ir = withActions({ idempotency: "never" });
    expect(names(ir)).toEqual(["AuditConfig"]);
    expect(names({ ...ir, packages: ["@stackra/database"] })).toEqual([
      "UnitOfWork",
      "AuditConfig",
    ]);
    const noActions: MemberIR = {
      ...ir,
      packages: ["@stackra/database"],
      classes: ir.classes.filter((declared) => declared.kind !== "action"),
    };
    expect(names(noActions)).toEqual([]);
  });

  it("reaches CallIsolation for a service that owns tenant rows, itself or through a hosted package (STA-2807)", () => {
    expect(names(owning())).toEqual(["CallIsolation", "AuditConfig"]);
    expect(names({ ...owning(), packages: ["@stackra/database"] })).toEqual([
      "UnitOfWork",
      "CallIsolation",
      "AuditConfig",
    ]);
    // An own model that extends an owned own model is owned too.
    const base = owning().classes.find((declared) => declared.kind === "model");
    if (base === undefined) throw new Error("the fixture declares a model");
    const plain = withActions({ idempotency: "never" });
    const child = {
      ...base,
      name: "RushOrder",
      traits: [],
      base: { name: base.name, own: true },
    } as unknown as DeclaredClass;
    expect(
      names({
        ...plain,
        classes: [...plain.classes.filter((declared) => declared.kind !== "model"), base, child],
      }),
    ).toEqual(["CallIsolation", "AuditConfig"]);
    const hosted: MemberIR = {
      ...plain,
      dependencies: [
        {
          package: "@acme/hosted",
          manifest: hostedManifest({ models: [{ name: "Ticket", traits: ["BelongsToTenant"] }] }),
        },
      ],
    };
    expect(names(hosted)).toEqual(["CallIsolation", "AuditConfig"]);
  });

  it("reaches CallIsolation for a service that declares @stackra/tenancy, and nothing tenant-wise otherwise", () => {
    const plain = withActions({ idempotency: "never" });
    expect(names(plain)).toEqual(["AuditConfig"]);
    expect(names({ ...plain, packages: ["@stackra/tenancy"] })).toEqual([
      "CallIsolation",
      "AuditConfig",
    ]);
  });

  it("reaches TenancyCheck only over a placement map or standing source that is not the memory one (STA-2807, STA-3545)", () => {
    const memoryOnly: MemberIR = {
      ...owning(),
      dependencies: [
        {
          package: "@stackra/tenancy",
          manifest: hostedManifest({
            member: "tenancy",
            package: "@stackra/tenancy",
            drivers: [placement("memory", "@stackra/tenancy")],
          }),
        },
      ],
    };
    expect(names(memoryOnly)).toEqual(["CallIsolation", "AuditConfig"]);
    // the owner of tenant state's standing source reaches the check without a placement map (STA-3545)
    const standing: MemberIR = {
      ...memoryOnly,
      dependencies: [
        ...memoryOnly.dependencies,
        {
          package: "@acme/tenants",
          manifest: hostedManifest({
            drivers: [
              {
                port: "TenantStanding",
                key: "tenancy.TenantStanding",
                candidates: ["remote"],
                classes: { remote: { class: "RemoteTenantStandingDriver", from: "@acme/tenants" } },
              },
            ],
          }),
        },
      ],
    };
    expect(names(standing)).toEqual(["CallIsolation", "TenancyCheck", "AuditConfig"]);
    const registry: MemberIR = {
      ...memoryOnly,
      dependencies: [
        ...memoryOnly.dependencies,
        {
          package: "@acme/registry",
          manifest: hostedManifest({ drivers: [placement("registry", "@acme/registry")] }),
        },
      ],
    };
    expect(names(registry)).toEqual(["CallIsolation", "TenancyCheck", "AuditConfig"]);
    const model = owning().classes.find((declared) => declared.kind === "model");
    if (model === undefined) throw new Error("the fixture declares a model");
    const ownPlacement = {
      ...model,
      name: "RegistryTenantPlacementDriver",
      kind: "driver",
      traits: [],
      partner: { name: "TenantPlacement", from: "@stackra/tenancy" },
    } as unknown as DeclaredClass;
    expect(names({ ...owning(), classes: [...owning().classes, ownPlacement] })).toEqual([
      "CallIsolation",
      "TenancyCheck",
      "AuditConfig",
    ]);
    // A placement map in a service that is not isolated reaches no guard.
    const plain = withActions({ idempotency: "never" });
    expect(names({ ...plain, classes: [...plain.classes, ownPlacement] })).toEqual(["AuditConfig"]);
  });

  it("reaches no TenancyCheck over a placement table a config picks, whose default is memory (ADR 0541)", () => {
    // Tenancy's own table: memory and postgres, picked at run time by `tenancy.tenant_stores.placement`, memory by
    // default and in dev and test. Gen cannot see the pick, so the guard would refuse every tenant call over memory.
    const configPicked: MemberIR = {
      ...owning(),
      dependencies: [
        {
          package: "@stackra/tenancy",
          manifest: hostedManifest({
            member: "tenancy",
            package: "@stackra/tenancy",
            drivers: [
              {
                port: "TenantPlacement",
                key: "tenancy.TenantPlacement",
                candidates: ["memory", "postgres"],
                classes: {
                  memory: { class: "MemoryTenantPlacementDriver", from: "@stackra/tenancy" },
                  postgres: {
                    class: "PostgresTenantPlacementDriver",
                    from: "@stackra/tenancy/node",
                  },
                },
                selectedBy: "config:tenancy.tenant_stores.placement",
              },
            ],
          }),
        },
      ],
    };
    expect(names(configPicked)).toEqual(["CallIsolation", "AuditConfig"]);
  });

  it("reaches nothing in a package", () => {
    expect(pipelinePorts({ ...COMMERCE_IR, layout: "package" })).toEqual([]);
    expect(
      pipelinePorts({
        ...owning(),
        layout: "package",
        packages: ["@stackra/database", "@stackra/tenancy"],
      }),
    ).toEqual([]);
  });
});
