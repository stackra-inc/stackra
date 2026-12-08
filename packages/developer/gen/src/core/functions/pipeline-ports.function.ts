/**
 * Stackra file contract:
 * Purpose: `pipelinePorts`, the ports the action pipeline itself requires for what a service declares, as tokens its
 *          wiring reaches, so each gets its driver table from the declared packages' manifests even when no
 *          constructor injects it:
 *          - `EventOutbox` when the service or a package it hosts declares an integration event (`ctx.publish` writes
 *            one), or an own action declares a `meter` or `analytics`;
 *          - `IdempotencyStore` when an own or hosted action is not `Idempotency.Never` (a sent key is honoured by
 *            default);
 *          - `DeviceSequenceStore` for an `offline` action, and `OfflineCapStore` when it has a `cap`;
 *          - `ReviewItemSink` for an action that `accepts` offline documents;
 *          - `StepUpCheck` for an action that declares `stepUp`;
 *          - `WorkflowRunner` when the service declares a workflow (`ctx.run` and `ctx.signal` start and wake it);
 *          - `UnitOfWork` when the service declares `@stackra/database` and has an own or hosted action, so the
 *            action's writes commit in one transaction (the database's `DatabaseUnitOfWorkDriver`);
 *          - `CallIsolation` when the service owns tenant rows (`ownsScopedRows`) or declares `@stackra/tenancy`, so
 *            every call runs in the caller's isolation transaction with `app.tenant_id` set (tenancy's
 *            `CallIsolationDriver`): without it the forced row-level policy refuses every write and hides every row;
 *          - `TenancyCheck` (tenancy's `RegionGuardDriver`) only where `CallIsolation` is reached and a placement map
 *            other than the empty `memory` one is declared (an own `TenantPlacement` driver, or a hosted package's
 *            non-`memory` candidate that no config picks): the guard fails closed on a tenant with no placement, so
 *            binding it over the empty map would refuse every tenant call. A driver table with `selectedBy` (such as
 *            tenancy's own, `config:tenancy.tenant_stores.placement`, ADR 0541) does not count: its default and its
 *            dev and test store is `memory`, and gen cannot see which candidate the runtime config picks, so binding
 *            the guard for it would refuse every tenant call in `stackra dev`, every test and every app that has not
 *            placed its tenants yet. It is off until a real placement map exists.
 *          - `AuditConfig` (a config row, `actions.audit`, from `STACKRA_ENVIRONMENT`) when an own or hosted action
 *            runs, so outside `dev` and `test` an action with no `AuditTrail` bound fails closed (STA-1571).
 * Boundary: pure; reads the IR only. A service only, like `replicaReadsPorts`: a package's own wiring is registered by
 *           its tests. A port no declared package ships a table for stays unbound, and the pipeline names the package
 *           to install. Before STA-2573 these ports were bound only where a constructor injected them, so a service
 *           that only published through `ctx.publish` threw "EventOutbox is not bound". Before STA-2807 a service
 *           that owns tenant rows reached no `CallIsolation`, so the pipeline ran `handle` outside the tenant
 *           transaction; `checkCallIsolation` reports such a service when no declared package ships the driver.
 *           `AuditConfig` is linked as a package config only when the declared @stackra/actions manifest lists it, so an
 *           older one adds nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (gen writes the wiring); ADR 0138 (as amended: the pipeline's steps); ADR 0239
 *                     (decision 1); ADR 0495 (decisions 1 to 3); ADR 0353 (decision 1); STA-2573, STA-2807; ADR 0212
 *                     (decisions 1 and 4: no action unaudited outside dev and test), STA-1571; ADR 0541 (a
 *                     config-picked placement table binds no guard).
 */
import { ownsScopedRows } from "#core/functions/owns-scoped-rows.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { TokenRef } from "#core/types/token-ref.type";

/** A port of `@stackra/actions/contracts`. */
const actionsPort = (name: string): TokenRef => ({
  class: { name, from: "@stackra/actions/contracts" },
});

/** The outbox port `ctx.publish`, meters and analytics write through. */
const EVENT_OUTBOX: TokenRef = {
  class: { name: "EventOutbox", from: "@stackra/events/contracts" },
};

/** The audit step's configuration: the running environment that decides whether an action needs an `AuditTrail`. */
const AUDIT_CONFIG: TokenRef = { class: { name: "AuditConfig", from: "@stackra/actions" } };

/**
 * The pipeline ports `ir`'s wiring must reach.
 *
 * @param ir - the member read by discovery.
 * @example
 * pipelinePorts(notifyIr).map((port) => port.class.name); // ["EventOutbox", "IdempotencyStore", "AuditConfig"]
 * pipelinePorts(notesIr).map((port) => port.class.name); // ["IdempotencyStore", "UnitOfWork", "CallIsolation", "AuditConfig"]
 */
export function pipelinePorts(ir: MemberIR): TokenRef[] {
  if (ir.layout !== "service") return [];
  const actions = ir.classes.filter((declared) => declared.kind === "action");
  const hosted = [
    ...ir.dependencies.map(({ manifest }) => manifest),
    ...(ir.contractsDependencies ?? []).map(({ manifest }) => manifest),
  ].filter((manifest) => manifest.kind !== "app");
  const some = (option: string): boolean =>
    actions.some((declared) => declared.options[option] !== undefined);
  const publishes =
    ir.classes.some((declared) => declared.kind === "integration_event") ||
    hosted.some((manifest) =>
      (manifest.events ?? []).some((event) => event.kind === "integration"),
    ) ||
    some("meter") ||
    some("analytics");
  const hostsActions = ir.dependencies.some(({ manifest }) =>
    (manifest.actions ?? []).some((action) => action.kind === "action"),
  );
  const keyed =
    actions.some((declared) => declared.options["idempotency"] !== "never") || hostsActions;
  const capped = actions.some(
    (declared) =>
      (declared.options["offline"] as { readonly cap?: unknown } | undefined)?.cap !== undefined,
  );
  const declares = (name: string): boolean =>
    (ir.packages ?? []).includes(name) ||
    ir.dependencies.some((dependency) => dependency.package === name);
  const acts =
    actions.length > 0 ||
    hosted.some((manifest) => (manifest.actions ?? []).some((action) => action.kind === "action"));
  const isolated = ownsScopedRows(ir) || declares("@stackra/tenancy");
  // The region guard fails closed on an unplaced tenant, so it is bound only over a placement map that is not empty.
  const placed =
    ir.classes.some(
      (declared) =>
        declared.kind === "driver" &&
        declared.abstract !== true &&
        declared.partner?.name === "TenantPlacement",
    ) ||
    hosted.some((manifest) =>
      (manifest.drivers ?? []).some(
        (driver) =>
          driver.port === "TenantPlacement" &&
          // A config-selected table runs `memory` (empty) until the runtime config picks another candidate.
          driver["selectedBy"] === undefined &&
          Object.keys((driver["classes"] ?? {}) as Record<string, unknown>).some(
            (name) => name !== "memory",
          ),
      ),
    );
  return [
    ...(publishes ? [EVENT_OUTBOX] : []),
    ...(keyed ? [actionsPort("IdempotencyStore")] : []),
    ...(some("offline") ? [actionsPort("DeviceSequenceStore")] : []),
    ...(capped ? [actionsPort("OfflineCapStore")] : []),
    ...(some("accepts") ? [actionsPort("ReviewItemSink")] : []),
    ...(some("stepUp") ? [actionsPort("StepUpCheck")] : []),
    ...(ir.classes.some((declared) => declared.kind === "workflow")
      ? [actionsPort("WorkflowRunner")]
      : []),
    ...(acts && declares("@stackra/database") ? [actionsPort("UnitOfWork")] : []),
    ...(isolated ? [actionsPort("CallIsolation")] : []),
    ...(isolated && placed ? [actionsPort("TenancyCheck")] : []),
    ...(actions.length > 0 || hostsActions ? [AUDIT_CONFIG] : []),
  ];
}
