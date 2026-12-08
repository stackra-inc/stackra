/**
 * Stackra file contract:
 * Purpose: unit tests of `TenantMembersConfig`, `TenantMembersOptions` and `TENANT_MEMBERS_CONFIG_SCHEMA`: keyed
 *          `tenancy.tenant_members`, defaults equal to the initializers (`owner`, no outside-member roles, seven days),
 *          a product's rules taken, and a malformed role code or lifetime refused.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 3); ADR 0294 (decisions 19, 20 and 26).
 */
import { buildConfig, ConfigInvalidError, configKey } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";

import { TenantMembersConfig } from "#config/tenant-members.config";
import { TENANT_MEMBERS_CONFIG_SCHEMA } from "#core/constants/tenant-members-config-schema.constant";
import { TenantMembersOptions } from "#core/schemas/tenant-members-options.schema";

describe("TenantMembersConfig", () => {
  it("is keyed tenancy.tenant_members with the shipped defaults", () => {
    expect(configKey(TenantMembersConfig, "tenancy")).toBe("tenancy.tenant_members");
    expect(schemaOf(TenantMembersOptions)).toBe(TENANT_MEMBERS_CONFIG_SCHEMA);
    expect({ ...new TenantMembersOptions() }).toEqual(TENANT_MEMBERS_CONFIG_SCHEMA.parse({}));
    expect(TENANT_MEMBERS_CONFIG_SCHEMA.parse({})).toEqual({
      ownerRole: "owner",
      externalRoles: [],
      invitationDays: 7,
    });
  });

  it("takes a product's rules", () => {
    const config = buildConfig(TenantMembersConfig, {
      values: { ownerRole: "principal", externalRoles: ["parent", "guardian"], invitationDays: 14 },
    });
    expect([config.ownerRole, config.externalRoles, config.invitationDays]).toEqual([
      "principal",
      ["parent", "guardian"],
      14,
    ]);
  });

  it.each([
    [{ ownerRole: "Owner" }],
    [{ externalRoles: ["a b"] }],
    [{ invitationDays: 0 }],
    [{ invitationDays: 91 }],
  ])("refuses %j", (values) => {
    expect(() => buildConfig(TenantMembersConfig, { values: values as never })).toThrow(
      ConfigInvalidError,
    );
  });
});
