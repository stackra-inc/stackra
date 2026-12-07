/**
 * Stackra file contract:
 * Purpose: `Membership`, one user's membership of a tenant as the `postgres` driver of `TenantMembers` keeps it: the
 *          user, the role code and whether the member is staff or an outside member.
 * Boundary: data and indexes. Key `tenancy.membership`, table `tenancy.memberships`, public ids `mbr_…`. Tenant-owned
 *           through `BelongsToTenant` with the forced equality policy, so another tenant's members are invisible and a
 *           session with no tenant sees none. One membership per (tenant, user). The person's name is identity's, never
 *           stored here; the user id is a public id only. The kind is a `MemberKind` code.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 3); ADR 0208 (memberships); ADR 0321 and 0323 d1 (`BelongsToTenant`); ADR
 *                     0239 (equality on `tenant_id`); ADR 0294 (decisions 4 and 20).
 */
import type { PublicId } from "@stackra/contracts";
import { HasPublicId, Index, Model, Timestamps } from "@stackra/model";

import type { MemberKind } from "#core/enums/member-kind.enum";
import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** One membership of a tenant. Traits add `id`, `tenantId` and the timestamps. */
@Index(["tenantId", "userId"], { unique: true })
@Index(["tenantId", "role"])
export class Membership extends Model.with(HasPublicId("mbr"), BelongsToTenant, Timestamps) {
  /** The user who holds the membership. */
  userId!: PublicId<"usr">;

  /** The role code, such as `admin`; its words are the host's. */
  role!: string;

  /** `internal` for staff, `external` for an outside member on a portal role. */
  kind!: MemberKind;
}
