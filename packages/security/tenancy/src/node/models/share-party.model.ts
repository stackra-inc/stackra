/**
 * Stackra file contract:
 * Purpose: `ShareParty`, one party's copy of a cross-tenant share as the `postgres` driver of `TenantShares` keeps it:
 *          the share's id, its two tenants, the two records, the item kinds with their terms, whether it crosses
 *          regions, and its state with the times it changed.
 * Boundary: data and indexes. Key `tenancy.share_party`, table `tenancy.share_parties`, public ids `tsr_…`.
 *           Tenant-owned through `BelongsToTenant` with the forced equality policy: each party keeps its own copy, so
 *           a tenant that is not a party sees neither, and a session with no tenant sees none. A check keeps the
 *           copy's tenant one of the two parties. One copy per (tenant, share). The two copies are written together,
 *           each in its own tenant's isolation, by `PostgresTenantSharesDriver`; the fields fixed at proposal
 *           (`proposer`, `receiver`, `source`, `items`, `crossRegion`, `proposedAt`) never change.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 3 and 6, second slice); ADR 0343 (decisions 1, 5 and 7); ADR 0321 and 0323
 *                     d1 (`BelongsToTenant`); ADR 0239; ADR 0294 (decisions 4 and 20).
 */
import type { PublicId } from "@stackra/contracts";
import { HasPublicId, Index, Model, Timestamps } from "@stackra/model";

import type { ShareStatus } from "#core/enums/share-status.enum";
import type { ShareItemTerms } from "#core/types/share-item-terms.type";
import type { SharedRecordRef } from "#core/types/shared-record-ref.type";
import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** One party's copy of a share. Traits add `id`, `tenantId` and the timestamps. */
@Index(["tenantId", "shareId"], { unique: true })
export class ShareParty extends Model.with(HasPublicId("tsr"), BelongsToTenant, Timestamps) {
  /** The share's public id (`shr_…`), the same in both parties' copies. */
  shareId!: PublicId<"shr">;

  /** The tenant that proposed the share and whose record is shared. */
  proposer!: PublicId<"scp">;

  /** The tenant asked to accept the share. */
  receiver!: PublicId<"scp">;

  /** The proposer's record: its kind and public id. */
  source!: SharedRecordRef;

  /** The receiver's record the share joins, once it accepted. */
  target: SharedRecordRef | null = null;

  /** Item kind to its terms; a kind not listed never travels. */
  items!: Record<string, ShareItemTerms>;

  /** Whether the tenants are in different regions or deployments: no event feed, only released items. */
  crossRegion!: boolean;

  /** Where the share stands. */
  status!: ShareStatus;

  /** When the share was proposed. */
  proposedAt!: Date;

  /** When the share was accepted, declined or revoked last. */
  changedAt!: Date;

  /** The tenant that revoked the share, once revoked. */
  revokedBy: PublicId<"scp"> | null = null;
}
