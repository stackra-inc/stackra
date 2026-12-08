/**
 * Stackra file contract:
 * Purpose: `hasRealDriver`, whether a service has a driver of a port other than the shipped `memory` one: an own,
 *          non-abstract driver of it, or a hosted package's non-`memory` candidate. Gen asks it for the tenancy step's
 *          two sources: `TenantPlacement` (a real placement map) and `TenantStanding` (a real source of where tenants
 *          stand). It decides whether gen binds a `TenancyCheck` at all and which one: tenancy's `RegionGuardDriver`
 *          (the standing check, then the region) over a real placement map, else `TenantStandingCheckDriver` (the
 *          standing check alone) over a real standing source. A hosted table a config picks (`selectedBy`, such as
 *          tenancy's `config:tenancy.tenant_stores.placement`, ADR 0541) does not count: its default and its dev and
 *          test store is `memory`, and gen cannot see which candidate the runtime config picks, so binding the step
 *          for it would refuse every tenant call in `stackra dev`, every test and every app not yet placed.
 * Boundary: pure; reads the IR only. Shared by `pipelinePorts` and `emitWiring`, so the reached port and its default
 *           never disagree. A `memory` driver of either port answers nothing real (an empty placement map, or every
 *           tenant active), so a service with only that binds no tenancy step: the region guard would refuse every
 *           unplaced tenant, and a standing check over the memory source would refuse no one while costing a scope
 *           lookup per call. A contracts-only dependency counts like a hosted one; an app's manifest never does.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (gen writes the wiring); ADR 0353 (decision 1); ADR 0138 (as amended: tenancy is the
 *                     first step); STA-2807; STA-3545; ADR 0541 (a config-picked table counts for nothing).
 */
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * Whether `ir` has a driver of `port` other than the `memory` one.
 *
 * @param ir - the member read by discovery.
 * @param port - the port's class name (`TenantPlacement`, `TenantStanding`).
 * @example
 * hasRealDriver(osTenancyIr, "TenantPlacement"); // true: it ships its own TenantPlacement driver
 * hasRealDriver(commerceIr, "TenantStanding"); // false: only tenancy's memory driver
 */
export function hasRealDriver(ir: MemberIR, port: string): boolean {
  const hosted = [
    ...ir.dependencies.map(({ manifest }) => manifest),
    ...(ir.contractsDependencies ?? []).map(({ manifest }) => manifest),
  ].filter((manifest) => manifest.kind !== "app");
  return (
    ir.classes.some(
      (declared) =>
        declared.kind === "driver" && declared.abstract !== true && declared.partner?.name === port,
    ) ||
    hosted.some((manifest) =>
      (manifest.drivers ?? []).some(
        (driver) =>
          driver.port === port &&
          // A config-selected table runs `memory` until the runtime config picks another candidate (ADR 0541).
          driver["selectedBy"] === undefined &&
          Object.keys((driver["classes"] ?? {}) as Record<string, unknown>).some(
            (name) => name !== "memory",
          ),
      ),
    )
  );
}
