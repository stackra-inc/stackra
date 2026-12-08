/**
 * Stackra file contract:
 * Purpose: `SharePartyService`, the module service over `ShareParty`, for the `postgres` driver of `TenantShares`: locks
 *          the session tenant's copy of a share, reads it, lists the tenant's copies, and writes a share into the
 *          session tenant's copy.
 * Boundary: a `CrudService<ShareParty>`, so every read and write runs in the caller's transaction and tenant session
 *           under row-level security: it reaches only the session tenant's copies, and the tenant column is the
 *           session's (`BelongsToTenant`), never input. Writing the other party's copy is the driver's, in that
 *           party's isolation. A write never changes the fields fixed at proposal: a share whose terms differ from the
 *           stored copy is refused (`share_transition_invalid`), judged by `sameShareTerms`.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 3 and 6, second slice); ADR 0343 (decisions 1, 5 and 7); ADR 0239; ADR 0160
 *                     (raw SQL in a module service method); ADR 0105 as amended by ADR 0294.
 */
import type { PublicId } from "@stackra/contracts";
import { CrudService } from "@stackra/database";

import { ShareTransitionInvalidError } from "#core/errors/share-transition-invalid.error";
import type { TenantShare } from "#core/types/tenant-share.type";
import { sameShareTerms } from "#node/functions/same-share-terms.function";
import type { ShareParty } from "#node/models/share-party.model";

/** The port's view of one copy. */
const shareOf = (row: ShareParty): TenantShare =>
  Object.freeze({
    id: row.shareId,
    proposer: row.proposer,
    receiver: row.receiver,
    source: row.source,
    ...(row.target === null ? {} : { target: row.target }),
    items: row.items,
    crossRegion: row.crossRegion,
    status: row.status,
    proposedAt: row.proposedAt,
    changedAt: row.changedAt,
    ...(row.revokedBy === null ? {} : { revokedBy: row.revokedBy }),
  });

/**
 * The session tenant's copies of its shares.
 *
 * @example
 * const share = await parties.copyOf(shareId);
 */
export class SharePartyService extends CrudService<ShareParty> {
  /** Locks the session tenant's copy of share `id` until the transaction ends; nothing when it has none. */
  async lockCopy(id: PublicId<"shr">): Promise<void> {
    // raw-sql: a lock that may find no row; the typed lock refuses a missing one. Row security keeps it to the tenant.
    await this.em().execute(
      'select "id" from "tenancy"."share_parties" where "share_id" = ? for update',
      [id],
    );
  }

  /** The session tenant's copy of share `id`, or `undefined`. */
  async copyOf(id: PublicId<"shr">): Promise<TenantShare | undefined> {
    const row = await this.findOne({ shareId: id } as never);
    return row === null ? undefined : shareOf(row);
  }

  /** Every share the session tenant is a party to, oldest proposal first. */
  async listCopies(): Promise<readonly TenantShare[]> {
    const rows = await this.find(
      {} as never,
      { orderBy: { proposedAt: "asc", id: "asc" } } as never,
    );
    return rows.map(shareOf);
  }

  /**
   * Writes `share` into the session tenant's copy: a new copy, or the state of the stored one.
   *
   * @throws ShareTransitionInvalidError when the stored copy's fixed fields differ from `share`'s.
   */
  async put(share: TenantShare): Promise<void> {
    const stored = await this.copyOf(share.id);
    const state = {
      target: share.target ?? null,
      status: share.status,
      changedAt: share.changedAt,
      revokedBy: share.revokedBy ?? null,
    };
    if (stored === undefined) {
      await this.insert({
        shareId: share.id,
        proposer: share.proposer,
        receiver: share.receiver,
        source: share.source,
        items: share.items,
        crossRegion: share.crossRegion,
        proposedAt: share.proposedAt,
        ...state,
      } as never);
      return;
    }
    if (!sameShareTerms(stored, share)) throw ShareTransitionInvalidError.create();
    await this.updateWhere({ shareId: share.id } as never, state as never);
  }
}
