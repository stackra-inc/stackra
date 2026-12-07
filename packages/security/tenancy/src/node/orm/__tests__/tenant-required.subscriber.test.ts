/**
 * Stackra file contract:
 * Purpose: unit tests of `TenantRequiredSubscriber` (STA-2829): a new `BelongsToTenant` row with no tenant (a platform
 *          call's insert, or an empty id) is refused with `TenantRequiredError` (`tenant_required`, HTTP 412) at
 *          `beforeCreate`; a row with a tenant, inside a `withTenant` call or set, passes; a model without the trait and
 *          a `BelongsToTenantOrPlatform` row with a null tenant pass.
 * Boundary: test only; plain models and the ORM's create event shape, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0096 (decision 4); ADR 0140; STA-2829.
 */
import type { PublicId } from "@stackra/contracts";
import { Enum } from "@stackra/contracts";
import { ErrorKind, isRefusal } from "@stackra/errors";
import { HasPublicId, Model } from "@stackra/model";
import { describe, expect, it } from "@stackra/testing";

import { TenantRequiredError } from "#core/index";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { TenantRequiredSubscriber } from "#node/orm/tenant-required.subscriber";
import { BelongsToTenantOrPlatform } from "#node/traits/belongs-to-tenant-or-platform.trait";
import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** A tenant-owned model. */
class Member extends Model.with(HasPublicId("mbr"), BelongsToTenant) {}

/** A model whose platform rows hold no tenant. */
class Setting extends Model.with(HasPublicId("set"), BelongsToTenantOrPlatform) {}

/** A model without the trait. */
class Note extends Model.with(HasPublicId("not")) {}

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2w3" as PublicId<"scp">;

/** The ORM's create event of `entity`. */
const created = (entity: object) => ({ entity, meta: { class: entity.constructor } });

/** What `beforeCreate` threw for `entity`, or `undefined`. */
function refusalOf(entity: object): unknown {
  try {
    new TenantRequiredSubscriber().beforeCreate(created(entity));
    return undefined;
  } catch (error) {
    return error;
  }
}

describe(TenantRequiredSubscriber, () => {
  it("refuses a tenant-owned row with no tenant as tenant_required (412)", () => {
    for (const member of [new Member(), Object.assign(new Member(), { tenantId: "" })]) {
      const refused = refusalOf(member);
      expect(isRefusal(refused, TenantRequiredError)).toBe(true);
      expect((refused as TenantRequiredError).code).toBe("tenant_required");
      expect(Enum.meta(ErrorKind, (refused as TenantRequiredError).kind).httpStatus).toBe(412);
    }
  });

  it("passes a tenant-owned row with a tenant, from the running call or set", () => {
    expect(refusalOf(ACTIVE_TENANT.run(TENANT, () => new Member()))).toBeUndefined();
    expect(refusalOf(Object.assign(new Member(), { tenantId: TENANT }))).toBeUndefined();
  });

  it("passes a model without the trait and a platform row of BelongsToTenantOrPlatform", () => {
    expect(refusalOf(new Note())).toBeUndefined();
    expect(refusalOf(Object.assign(new Setting(), { tenantId: null }))).toBeUndefined();
  });
});
