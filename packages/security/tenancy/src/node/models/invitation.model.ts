/**
 * Stackra file contract:
 * Purpose: `Invitation`, one invitation to a tenant as the `postgres` driver of `TenantMembers` keeps it: where it
 *          went, the role and kind it grants, where it stands, when it stops working, and who sent it.
 * Boundary: data and indexes. Key `tenancy.invitation`, table `tenancy.invitations`, public ids `inv_…`. Tenant-owned
 *           through `BelongsToTenant` with the forced equality policy. The email address is personal: it rests sealed
 *           with the tenant's key (`HasEncryptedFields({ scope: "tenantId" })`), so a row copied to another tenant does
 *           not open, and it is never logged. `UserStamps` records the sender from the call's actor, never from input.
 *           The kind and status are `MemberKind` and `InvitationStatus` codes; `expired` is never stored: a pending
 *           invitation past `expiresAt` reads as expired.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 3); ADR 0208 (memberships); ADR 0476 (sealed fields); ADR 0465 (decision 5:
 *                     classified personal data); ADR 0239; ADR 0294 (decisions 4 and 20).
 */
import { DataClassification } from "@stackra/contracts";
import {
  HasEncryptedFields,
  HasPublicId,
  Index,
  Model,
  Timestamps,
  UserStamps,
} from "@stackra/model";
import { Classified } from "@stackra/validation";

import { InvitationStatus } from "#core/enums/invitation-status.enum";
import type { MemberKind } from "#core/enums/member-kind.enum";
import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** One invitation to a tenant. Traits add `id`, `tenantId`, the timestamps and the user stamps. */
@Index(["tenantId", "status"])
export class Invitation extends Model.with(
  HasPublicId("inv"),
  BelongsToTenant,
  Timestamps,
  UserStamps,
  HasEncryptedFields({ scope: "tenantId" }, "email"),
) {
  /** Where the invitation went; personal, so it rests sealed with the tenant's key. */
  @Classified(DataClassification.Personal)
  email!: string;

  /** The role code the invitation grants. */
  role!: string;

  /** `internal` for staff, `external` for an outside member. */
  kind!: MemberKind;

  /** Where the invitation stands; a pending one past its expiry reads as expired. */
  status: InvitationStatus = InvitationStatus.Pending;

  /** When it stops working. */
  expiresAt!: Date;
}
