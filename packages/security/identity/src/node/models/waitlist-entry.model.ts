/**
 * Stackra file contract:
 * Purpose: `WaitlistEntry`, one person waiting to sign up while sign-up is gated (STA-3546): their email, whether an
 *          admin let them in, and when and by whom.
 * Boundary: data only. Key `identity.waitlist_entry`, table `identity.waitlist_entries` (migration `identity.0002`),
 *           public ids `wle_…`. Owned through @stackra/tenancy's `BelongsToTenantOrPlatform`: a row joined in a
 *           tenant's call is that tenant's (sign-up into that tenant), one joined outside any tenant is the
 *           platform's (the product's own sign-up), and each sees only its own. The email is stored trimmed and
 *           lower-cased, once per owner (the migration's unique index, NULLs not distinct); it is personal data, shown
 *           only to admins on the waitlist page and never logged, put in an event or returned to the joiner. The status
 *           moves only `waiting` to `admitted`, through `WaitlistService`; the admin list's indexes
 *           are declared here (`@Index`) and in the migration, so `stackra db diff` never proposes dropping one.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 6, 11, 20 and 27); ADR 0133 (traits); ADR 0134 (classification); ADR
 *                     0321 and 0323 d1; ADR 0239 (the platform form); STA-3546.
 */
import { DataClassification } from "@stackra/contracts";
import type { OptionalProps } from "@stackra/database";
import { HasPublicId, Index, Model, Timestamps } from "@stackra/model";
import { BelongsToTenantOrPlatform } from "@stackra/tenancy/node";
import { Classified, Str } from "@stackra/validation";

import { WaitlistStatus } from "#contracts/enums/waitlist-status.enum";

/** One email on one owner's waitlist; the traits give the id, the owner and the timestamps. */
@Index(["tenantId", "status", "createdAt"])
@Index(["tenantId", "createdAt"])
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: merged with the [OptionalProps] augmentation below
export class WaitlistEntry extends Model.with(
  HasPublicId("wle"),
  BelongsToTenantOrPlatform,
  Timestamps,
) {
  /** The email the person joined with, trimmed and lower-cased; unique per owner; personal data. */
  @Classified(DataClassification.Personal)
  @Str({
    min: 3,
    max: 254,
  })
  email!: string;

  /** The public id of the person or agent who admitted or invited it; null while it waits. */
  @Str({ max: 64 })
  admittedBy: string | null = null;

  /** Waiting, or admitted and so allowed to sign up while sign-up is gated. */
  status: WaitlistStatus = WaitlistStatus.Waiting;

  /** When the entry was admitted; null while it waits. */
  admittedAt: Date | null = null;

  /** True when an admin invited the email directly instead of admitting a waiting entry. */
  invited = false;

  /** Whether this entry lets its email sign up while sign-up is gated. */
  get isAdmitted(): boolean {
    return this.status === WaitlistStatus.Admitted;
  }
}

// shortcut: the `[OptionalProps]` augmentation is written by hand so `create` may leave out what the traits and the
// initializers fill; remove it once gen writes the entity files (STA-339).
/** Marks the `WaitlistEntry` fields the model fills itself (`[OptionalProps]`). */
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: the generated `[OptionalProps]` augmentation merges into the model, as gen's entity files do
export interface WaitlistEntry {
  /** The fields a create may leave out, because the traits and the initializers fill them. */
  [OptionalProps]?:
    | "id"
    | "tenantId"
    | "createdAt"
    | "updatedAt"
    | "status"
    | "admittedAt"
    | "admittedBy"
    | "invited"
    | "isAdmitted";
}
