/**
 * Stackra file contract:
 * Purpose: unit tests of `TenantStandingCheckDriver`, `checkTenantStanding`, `MemoryTenantStandingDriver` and the
 *          tenant standing configuration: an active tenant, a platform call and a scope above every tenant pass; by
 *          default a suspended tenant's action is refused `tenant_suspended` (also through a branch, and from the scope
 *          the actor claims) while its query runs, and a closed tenant's action and query are refused `tenant_closed`;
 *          the platform area is left alone; what a standing blocks is configuration (`nothing`, `everything`); the
 *          memory driver knows an unknown tenant as active; a malformed configuration is refused.
 * Boundary: test only; the tree is the scope package's memory driver, the config is built from values here.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0138 (as amended: tenancy is the first step); STA-3545.
 */
import { type CallDescriptor, TenancyCheck } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { ActorKind, ApiArea, type PublicId, type ScopeRef } from "@stackra/contracts";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import type { ScopeEntry } from "@stackra/scope/contracts";
import { describe, expect, it } from "@stackra/testing";

import { TenantStandingConfig } from "#config/tenant-standing.config";
import { TENANT_STANDING_CONFIG_SCHEMA } from "#core/constants/tenant-standing-config-schema.constant";
import { MemoryTenantStandingDriver } from "#core/drivers/memory-tenant-standing.driver";
import { TenantStandingCheckDriver } from "#core/drivers/tenant-standing-check.driver";
import { StandingBlock } from "#core/enums/standing-block.enum";
import { TenantStandingState } from "#core/enums/tenant-standing-state.enum";
import { TenantClosedError } from "#core/errors/tenant-closed.error";
import { TenantSuspendedError } from "#core/errors/tenant-suspended.error";
import { TenantStandingOptions } from "#core/schemas/tenant-standing-options.schema";

const ROOT: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w0",
  path: "platform",
  level: "platform",
  name: "Platform",
};
const ACTIVE: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1",
  path: "platform.open_shop",
  level: "tenant",
  name: "Open shop",
};
const HELD: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w2",
  path: "platform.held_shop",
  level: "tenant",
  name: "Held shop",
};
const HELD_BRANCH: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w3",
  path: "platform.held_shop.berlin",
  level: "branch",
  name: "Berlin",
};
const CLOSED: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w4",
  path: "platform.closed_shop",
  level: "tenant",
  name: "Closed shop",
};

const tree = new MemoryScopeTreeDriver().seed([ROOT, ACTIVE, HELD, HELD_BRANCH, CLOSED]);
const standing = new MemoryTenantStandingDriver()
  .set(HELD.id as PublicId<"scp">, TenantStandingState.Suspended)
  .set(CLOSED.id as PublicId<"scp">, TenantStandingState.Closed);

/** A call of `kind` in `scope` on `area`, or a platform call. */
function callIn(
  scope: ScopeRef | undefined,
  kind: "action" | "query" = "action",
  area: ApiArea = ApiArea.App,
): CallDescriptor {
  return {
    callId: "call_1",
    type: Object,
    kind,
    key: kind === "action" ? "catalogue.product.create@1" : "catalogue.product.list@1",
    actor: { kind: ActorKind.Job, id: "job_01j9z3k4m5n6p7q8r9s0t1v2w9" },
    ...(scope === undefined ? {} : { scope }),
    area,
  };
}

/** A check over `values` of the standing configuration (the defaults when none). */
const checkWith = (
  values: { suspended?: StandingBlock; closed?: StandingBlock; exemptAreas?: ApiArea[] } = {},
) => new TenantStandingCheckDriver(standing, buildConfig(TenantStandingConfig, { values }), tree);

/** What `check` refused `call` with, or `undefined`. */
const refusalOf = (check: TenantStandingCheckDriver, call: CallDescriptor) =>
  check.check(call).then(
    () => undefined,
    (error: unknown) => error,
  );

describe("TenantStandingCheckDriver", () => {
  const check = checkWith();

  it("is a TenancyCheck driver", () => {
    expect(check).toBeInstanceOf(TenancyCheck);
  });

  it("passes an active tenant, a platform call and a scope above every tenant", async () => {
    for (const call of [callIn(ACTIVE), callIn(undefined), callIn(ROOT), callIn(ACTIVE, "query")])
      expect(await refusalOf(check, call)).toBeUndefined();
  });

  it("refuses a suspended tenant's action, also through a branch, and lets its query run", async () => {
    for (const scope of [HELD, HELD_BRANCH])
      expect(await refusalOf(check, callIn(scope))).toBeInstanceOf(TenantSuspendedError);
    expect(await refusalOf(check, callIn(HELD, "query"))).toBeUndefined();
  });

  it("finds the tenant from the scope the actor claims when the call names none", async () => {
    const claimed: CallDescriptor = { ...callIn(undefined), scopeId: HELD_BRANCH.id };
    expect(await refusalOf(check, claimed)).toBeInstanceOf(TenantSuspendedError);
  });

  it("refuses a closed tenant's action and query", async () => {
    for (const kind of ["action", "query"] as const)
      expect(await refusalOf(check, callIn(CLOSED, kind))).toBeInstanceOf(TenantClosedError);
  });

  it("leaves the platform area alone, so an operator can act for a held tenant", async () => {
    for (const scope of [HELD, CLOSED])
      expect(await refusalOf(check, callIn(scope, "action", ApiArea.Platform))).toBeUndefined();
  });

  it("blocks what the configuration says", async () => {
    const strict = checkWith({
      suspended: StandingBlock.Everything,
      closed: StandingBlock.Nothing,
    });
    expect(await refusalOf(strict, callIn(HELD, "query"))).toBeInstanceOf(TenantSuspendedError);
    expect(await refusalOf(strict, callIn(CLOSED))).toBeUndefined();
    const none = checkWith({ exemptAreas: [] });
    expect(await refusalOf(none, callIn(HELD, "action", ApiArea.Platform))).toBeInstanceOf(
      TenantSuspendedError,
    );
  });
});

describe("MemoryTenantStandingDriver", () => {
  it("answers what was set, and active for any other tenant", async () => {
    await expect(standing.of(HELD.id as PublicId<"scp">)).resolves.toBe("suspended");
    await expect(standing.of(ACTIVE.id as PublicId<"scp">)).resolves.toBe("active");
  });
});

describe("TenantStandingOptions", () => {
  it("is registered with the shipped schema, with equal defaults", () => {
    expect({ ...new TenantStandingOptions() }).toEqual(TENANT_STANDING_CONFIG_SCHEMA.parse({}));
    expect(TENANT_STANDING_CONFIG_SCHEMA.parse({})).toEqual({
      suspended: "actions",
      closed: "everything",
      exemptAreas: ["platform"],
    });
  });

  it("refuses an unknown block or area", () => {
    for (const value of [{ suspended: "reads" }, { exemptAreas: ["ops"] }])
      expect(TENANT_STANDING_CONFIG_SCHEMA.safeParse(value).success).toBe(false);
  });
});
