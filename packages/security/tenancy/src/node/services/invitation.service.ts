/**
 * Stackra file contract:
 * Purpose: `InvitationService`, the module service over `Invitation`, for the `postgres` driver of `TenantMembers`:
 *          sends an invitation, reads a keyset page of them newest first, and revokes a pending one.
 * Boundary: a `CrudService<Invitation>`, so every read and write runs in the caller's transaction and tenant session
 *           under row-level security: another tenant's invitations are invisible, and a revoke of one changes nothing.
 *           The sender is the call's actor, stamped by the unit of work (`UserStamps`), never input; a call with no
 *           acting user is refused and nothing is kept. The address is sealed at rest by the encrypted-fields
 *           subscriber and never logged. An invitation past its expiry reads as `expired`; nothing rewrites it.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 3); ADR 0208 (memberships); ADR 0133 (decision 7: user stamps); ADR 0476;
 *                     ADR 0239; ADR 0105 as amended by ADR 0294.
 */
import type { PublicId } from "@stackra/contracts";
import { CrudService } from "@stackra/database";

import type { TenantInvitation } from "#contracts/types/tenant-invitation.type";
import { Invitation } from "#node/models/invitation.model";

/** The port's view of one row at `now`. */
const invitationOf = (row: Invitation, now: Date): TenantInvitation =>
  Object.freeze({
    id: row.id,
    email: row.email,
    role: row.role,
    kind: row.kind,
    status: row.status === "pending" && row.expiresAt <= now ? "expired" : row.status,
    invitedBy: row.createdBy as PublicId<"usr">,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  });

/**
 * A tenant's invitations.
 *
 * @example
 * const id = await invitations.send({ email, role: "staff", kind: "internal" }, expiresAt);
 */
export class InvitationService extends CrudService<Invitation> {
  /**
   * Sends an invitation that stops working at `expiresAt`, stamped with the acting user.
   *
   * @throws RangeError when the call has no acting user; nothing is kept.
   */
  send(
    input: {
      readonly email: string;
      readonly role: string;
      readonly kind: "internal" | "external";
    },
    expiresAt: Date,
  ): Promise<PublicId<"inv">> {
    return this.step(() =>
      this.em().transactional(async (em) => {
        const row = em.create(Invitation, { ...input, expiresAt } as never);
        await em.flush();
        if (row.createdBy === null)
          throw new RangeError("An invitation is sent by a user; this call has no acting user");
        return row.id;
      }),
    );
  }

  /** A page of the invitations, newest first, after `cursor` (an invitation id), as they stand at `now`. */
  async pageOf(input: {
    readonly cursor?: PublicId<"inv"> | undefined;
    readonly limit: number;
    readonly now: Date;
  }): Promise<{
    readonly items: readonly TenantInvitation[];
    readonly nextCursor: string | null;
    readonly hasMore: boolean;
  }> {
    const rows = await this.find(
      (input.cursor === undefined ? {} : { id: { $lt: input.cursor } }) as never,
      { orderBy: { id: "desc" }, limit: input.limit + 1 } as never,
    );
    const items = rows.slice(0, input.limit).map((row) => invitationOf(row, input.now));
    const hasMore = rows.length > input.limit;
    return { items, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null, hasMore };
  }

  /** Revokes invitation `id` when it is pending and the session sees it; any other is left as it is. */
  async revoke(id: PublicId<"inv">): Promise<void> {
    await this.updateWhere({ id, status: "pending" } as never, { status: "revoked" } as never);
  }
}
