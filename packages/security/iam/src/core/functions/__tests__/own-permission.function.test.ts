/**
 * Stackra file contract:
 * Purpose: unit tests of `ownPermission`: a key or a registered static gets the `.own` suffix once, and a key that
 *          already has it is refused.
 * Boundary: test only; the permission registry is cleared before each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0208 (amendment of 2026-12-09, STA-3980: the `.own` suffix).
 */
import { PERMISSION_REGISTRY, Permissions, registerPermissions } from "@stackra/container";
import { Permission } from "@stackra/contracts";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { ownPermission } from "#core/functions/own-permission.function";

class TicketPermissions extends Permissions {
  static readonly read = Permission.L0;
}

describe(ownPermission, () => {
  beforeEach(() => {
    PERMISSION_REGISTRY.clear();
    registerPermissions([{ type: TicketPermissions, keys: { read: "support.ticket.read" } }]);
  });

  it("adds the suffix to a key and to a registered static", () => {
    expect(ownPermission("support.ticket.read")).toBe("support.ticket.read.own");
    expect(ownPermission(TicketPermissions.read)).toBe("support.ticket.read.own");
  });

  it("refuses a key that already has it", () => {
    expect(() => ownPermission("support.ticket.read.own")).toThrow(TypeError);
  });
});
