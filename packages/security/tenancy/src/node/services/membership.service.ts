/**
 * Stackra file contract:
 * Purpose: `MembershipService`, the module service over `Membership`, for the `postgres` driver of `TenantMembers`:
 *          a keyset page of the members, admitting a user, changing a role and ending a membership, keeping one holder
 *          of the owner role.
 * Boundary: a `CrudService<Membership>`, so every read and write runs in the caller's transaction and tenant session
 *           under row-level security: another tenant's members are invisible, and a change to one is `not_found`. The
 *           tenant column is the session's (`BelongsToTenant`), never input. The last-owner check locks every owner row
 *           of the tenant first (`for update`), so two concurrent demotions cannot leave a tenant with no owner.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 3); ADR 0208 (memberships); ADR 0239; ADR 0105 as amended by ADR 0294; ADR
 *                     0160 (raw SQL in a module service method).
 */
import type { PublicId } from "@stackra/contracts";
import { CrudService } from "@stackra/database";

import type { TenantMember } from "#contracts/types/tenant-member.type";
import { LastOwnerRefusedError } from "#core/errors/last-owner-refused.error";
import type { Membership } from "#node/models/membership.model";

/** The port's view of one row; tenancy holds no name, so it is null until identity fills it. */
const memberOf = (row: Membership): TenantMember =>
  Object.freeze({
    membershipId: row.id,
    userId: row.userId,
    name: null,
    role: row.role,
    kind: row.kind,
    state: row.kind === "external" ? "external" : "active",
  });

/** `text` with the `LIKE` wildcards and the escape character escaped. */
const literal = (text: string): string => text.replaceAll(/[\\%_]/g, (char) => `\\${char}`);

/**
 * A tenant's memberships.
 *
 * @example
 * const { items, nextCursor } = await memberships.pageOf({ limit: 20 });
 */
export class MembershipService extends CrudService<Membership> {
  /** A page of the members in id order, after `cursor` (a membership id), filtered by kind and by `search` in the role. */
  async pageOf(input: {
    readonly search?: string | undefined;
    readonly kind?: "internal" | "external" | undefined;
    readonly cursor?: PublicId<"mbr"> | undefined;
    readonly limit: number;
  }): Promise<{ readonly items: readonly TenantMember[]; readonly nextCursor: string | null }> {
    const where = {
      ...(input.kind === undefined ? {} : { kind: input.kind }),
      ...(input.search === undefined || input.search === ""
        ? {}
        : { role: { $like: `%${literal(input.search)}%` } }),
      ...(input.cursor === undefined ? {} : { id: { $gt: input.cursor } }),
    };
    const rows = await this.find(
      where as never,
      {
        orderBy: { id: "asc" },
        limit: input.limit + 1,
      } as never,
    );
    const items = rows.slice(0, input.limit).map(memberOf);
    return {
      items,
      nextCursor: rows.length > input.limit ? (items.at(-1)?.membershipId ?? null) : null,
    };
  }

  /** Admits `userId` to the session's tenant with `role`; the acceptance flow and seeding call it. */
  async admit(
    userId: PublicId<"usr">,
    role: string,
    kind: "internal" | "external",
  ): Promise<TenantMember> {
    return memberOf(await this.insert({ userId, role, kind } as never));
  }

  /**
   * Gives membership `id` the role `role`, after `check(kind)` passes. Demoting the last holder of `ownerRole` is
   * refused.
   *
   * @throws NotFoundError when the session sees no such membership (another tenant's included).
   * @throws LastOwnerRefusedError when it would leave the tenant with no holder of `ownerRole`.
   */
  changeRole(
    id: PublicId<"mbr">,
    role: string,
    ownerRole: string,
    check: (kind: "internal" | "external") => void,
  ): Promise<void> {
    return this.step(() =>
      this.em().transactional(async () => {
        const owners = await this.lockOwners(ownerRole);
        const member = await this.lock({ id } as never);
        if (member.role === ownerRole && role !== ownerRole && owners <= 1)
          throw LastOwnerRefusedError.create();
        check(member.kind);
        await this.updateWhere({ id } as never, { role } as never);
      }),
    );
  }

  /**
   * Ends membership `id`. Removing the last holder of `ownerRole` is refused.
   *
   * @throws NotFoundError when the session sees no such membership (another tenant's included).
   * @throws LastOwnerRefusedError when it would leave the tenant with no holder of `ownerRole`.
   */
  end(id: PublicId<"mbr">, ownerRole: string): Promise<void> {
    return this.step(() =>
      this.em().transactional(async () => {
        const owners = await this.lockOwners(ownerRole);
        const member = await this.lock({ id } as never);
        if (member.role === ownerRole && owners <= 1) throw LastOwnerRefusedError.create();
        await this.deleteWhere({ id } as never);
      }),
    );
  }

  /** Locks every holder of `ownerRole` in the session's tenant and counts them. */
  private async lockOwners(ownerRole: string): Promise<number> {
    // raw-sql: one statement locks every owner row; the typed lock takes one row. Row security keeps it to the tenant.
    const rows = (await this.em().execute(
      'select "id" from "tenancy"."memberships" where "role" = ? for update',
      [ownerRole],
    )) as readonly unknown[];
    return rows.length;
  }
}
