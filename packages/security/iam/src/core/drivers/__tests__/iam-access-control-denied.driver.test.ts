/**
 * Stackra file contract:
 * Purpose: unit tests of the denial record of `IamAccessControlDriver` (STA-3958): each denial adds one to the
 *          `iam.denied` counter labelled by its `IamDenialReason` and writes one `iam.denied@1` audit entry (permission,
 *          reason, scope, never shown to the caller); `AuditConfig.sampling` can leave the entry out while the counter
 *          still counts; a driver with no container, or a failing trail, still answers with the bare `ForbiddenError`.
 * Boundary: test only; the source is `MemoryPolicySourceDriver`, the tree `MemoryScopeTreeDriver`, and the container a
 *           map of recording ports.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0138.
 */
import { AuditConfig } from "@stackra/actions";
import { AuditTrail, type AuditEntry, type CallDescriptor } from "@stackra/actions/contracts";
import {
  type AnyClass,
  type Container,
  Driver,
  PERMISSION_REGISTRY,
  Permissions,
  registerPermissions,
} from "@stackra/container";
import {
  type Actor,
  ActorKind,
  ApiArea,
  Clock,
  Metrics,
  Permission,
  Realm,
  type ScopeRef,
} from "@stackra/contracts";
import { ForbiddenError } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { IAM_DENIED_AUDIT_EVENT } from "#core/constants/iam-denied-audit-event.constant";
import { IamAccessControlDriver } from "#core/drivers/iam-access-control.driver";
import { MemoryPolicySourceDriver } from "#core/drivers/memory-policy-source.driver";
import { IamDenialReason } from "#core/enums/iam-denial-reason.enum";
import { PolicyDecisionPointService } from "#core/services/policy-decision-point.service";

/** Always 2026-12-09 09:00 UTC. */
class FixedClockDriver extends Driver(Clock) {
  now(): Date {
    return new Date("2026-12-09T09:00:00Z");
  }
}

class OrderPermissions extends Permissions {
  static readonly read = Permission.L0;

  static readonly cancel = Permission.L2;
}

class CancelOrder {}

const ROOT: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2r1", path: "platform" };
const ACME: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1", path: "platform.acme" };

const customer: Actor = {
  kind: ActorKind.User,
  id: "usr_01j9z3k4m5n6p7q8r9s0t1v2c1",
  realm: Realm.Customer,
  scopeId: ACME.id,
};

/** A call of `permission` by the customer, acting in Acme. */
function callOf(permission?: string): CallDescriptor {
  return {
    callId: "call_1",
    type: CancelOrder,
    kind: "action",
    key: "orders.order.cancel@1",
    ...(permission === undefined ? {} : { permission }),
    actor: customer,
    scopeId: ACME.id,
    scope: ACME,
    area: ApiArea.App,
  };
}

/** Recording `Metrics`, `AuditTrail` and, when given, `AuditConfig` in a container stand-in. */
function portsWith(
  options: { readonly sampling?: Record<string, number>; readonly failing?: boolean } = {},
) {
  const counted: unknown[][] = [];
  const entries: AuditEntry[] = [];
  const bindings = new Map<unknown, object>([
    [Metrics, { counter: (...args: unknown[]) => counted.push(args) }],
    [
      AuditTrail,
      {
        record: async (entry: AuditEntry) => {
          if (options.failing === true) throw new Error("trail down");
          entries.push(entry);
        },
      },
    ],
  ]);
  if (options.sampling !== undefined) bindings.set(AuditConfig, { sampling: options.sampling });
  const container = {
    has: (token: AnyClass) => bindings.has(token),
    get: (token: AnyClass) => bindings.get(token),
  } as unknown as Container;
  return { container, counted, entries };
}

/** The driver over grants of read only at the root, with `container` when given. */
function driverWith(container?: Container): IamAccessControlDriver {
  const source = new MemoryPolicySourceDriver();
  source.load({
    grants: [{ role: "viewer", scope: ROOT }],
    roles: { viewer: ["orders.order.read"] },
  });
  return new IamAccessControlDriver(
    new PolicyDecisionPointService(source, new FixedClockDriver()),
    new MemoryScopeTreeDriver().seed([
      { ...ROOT, level: "platform", name: "Platform" },
      { ...ACME, level: "product", name: "Acme" },
    ]),
    container,
  );
}

describe("IamAccessControlDriver denials (STA-3958)", () => {
  beforeEach(() => {
    PERMISSION_REGISTRY.clear();
    registerPermissions([
      {
        type: OrderPermissions,
        keys: { read: "orders.order.read", cancel: "orders.order.cancel" },
      },
    ]);
  });

  it("counts a missing grant and audits its decision, still refusing with a bare ForbiddenError", async () => {
    const { container, counted, entries } = portsWith();
    await expect(
      driverWith(container).require(callOf("orders.order.cancel")),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(counted).toEqual([
      [IAM_DENIED_AUDIT_EVENT.name, 1, { reason: IamDenialReason.NoGrant }],
    ]);
    expect(entries).toHaveLength(1);
    const [entry] = entries;
    expect(entry?.call.key).toBe("iam.denied@1");
    expect(entry?.call.actor).toBe(customer);
    expect(entry?.call.scopeId).toBe(ACME.id);
    expect(entry?.outcome).toBe("refused");
    expect(entry?.code).toBe("forbidden");
    expect(entry?.fields).toEqual({
      callId: "call_1",
      key: "orders.order.cancel@1",
      kind: "action",
      reason: "no_grant",
      permission: "orders.order.cancel",
      scopeId: ACME.id,
      scopePath: ACME.path,
    });
  });

  it("names a call without a permission as no_permission", async () => {
    const { container, counted } = portsWith();
    await expect(driverWith(container).require(callOf())).rejects.toBeInstanceOf(ForbiddenError);
    expect(counted).toEqual([
      [IAM_DENIED_AUDIT_EVENT.name, 1, { reason: IamDenialReason.NoPermission }],
    ]);
  });

  it("records nothing for an allowed call", async () => {
    const { container, counted, entries } = portsWith();
    await expect(
      driverWith(container).require(callOf("orders.order.read")),
    ).resolves.toBeUndefined();
    expect(counted).toEqual([]);
    expect(entries).toEqual([]);
  });

  it("leaves the entry out at a configured sample rate of 0, and still counts", async () => {
    const { container, counted, entries } = portsWith({ sampling: { "iam.denied": 0 } });
    await expect(
      driverWith(container).require(callOf("orders.order.cancel")),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(counted).toHaveLength(1);
    expect(entries).toEqual([]);
  });

  it("answers the same with no container, and when the trail fails", async () => {
    await expect(driverWith().require(callOf("orders.order.cancel"))).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    const { container } = portsWith({ failing: true });
    await expect(
      driverWith(container).require(callOf("orders.order.cancel")),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
