/**
 * Stackra file contract:
 * Purpose: `PostgresTenantMembersDriver`, the server's `postgres` driver of `TenantMembers`: the active tenant's
 *          members and invitations in `tenancy.memberships` and `tenancy.invitations`, through `MembershipService` and
 *          `InvitationService`, under the rules of `TenantMembersConfig`.
 * Boundary: acts on the running call's tenant only (`withTenant`); outside one it refuses (`tenant_required`) before
 *           any read or write, and row security hides every other tenant's rows besides. Pages hold 1 to 100 rows (20
 *           when unnamed) and page by an opaque cursor, the last row's id; a cursor that is not one is refused. The
 *           refusals are the port's: `last_owner_refused`, `external_role_not_allowed`. Addresses are never logged.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 3); ADR 0260 (client ports); ADR 0208 (memberships); ADR 0239; ADR 0140.
 */
import { Driver } from "@stackra/container";
import type { Clock, PublicId } from "@stackra/contracts";

import type { TenantMembersConfig } from "#config/tenant-members.config";
import { TenantMembers } from "#contracts/ports/tenant-members.port";
import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { refuseMemberRole } from "#core/functions/refuse-member-role.function";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import type { InvitationService } from "#node/services/invitation.service";
import type { MembershipService } from "#node/services/membership.service";

/** A page size when the caller names none, and the most a page holds. */
const PAGE = { fallback: 20, max: 100 } as const;

/** A day in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** A page size within 1 to 100; 20 when absent. */
function limitOf(limit: number | undefined): number {
  if (limit === undefined) return PAGE.fallback;
  if (!Number.isInteger(limit) || limit < 1 || limit > PAGE.max)
    throw new RangeError(`A page holds 1 to ${PAGE.max} rows, got ${limit}`);
  return limit;
}

/** `cursor` as a public id of `prefix`, or `undefined` when absent. */
function cursorOf<P extends "mbr" | "inv">(
  cursor: string | undefined,
  prefix: P,
): PublicId<P> | undefined {
  if (cursor === undefined) return undefined;
  if (!new RegExp(`^${prefix}_[0-9a-hjkmnp-tv-z]{26}$`).test(cursor))
    throw new RangeError("The cursor is not one this list gave");
  return cursor as PublicId<P>;
}

/**
 * Members and invitations in Postgres, for the active tenant.
 * @example
 * await tenancy.withTenant(actor, () => members.list({ limit: 20 }));
 */
export class PostgresTenantMembersDriver extends Driver(TenantMembers) {
  /** The membership rows. */
  private readonly memberships: MembershipService;

  /** The invitation rows. */
  private readonly sent: InvitationService;

  /** The owner role, the outside-member roles and the invitation lifetime. */
  private readonly rules: TenantMembersConfig;

  /** Gives an invitation its expiry and tells an expired one. */
  private readonly clock: Clock;

  /**
   * @param memberships - the model service over `tenancy.memberships`.
   * @param sent - the model service over `tenancy.invitations`.
   * @param rules - the member rules.
   * @param clock - the time source.
   */
  constructor(
    memberships: MembershipService,
    sent: InvitationService,
    rules: TenantMembersConfig,
    clock: Clock,
  ) {
    super();
    this.memberships = memberships;
    this.sent = sent;
    this.rules = rules;
    this.clock = clock;
  }

  /** A page of the members (`TenantMembers.list`). */
  list(input: Parameters<TenantMembers["list"]>[0]): ReturnType<TenantMembers["list"]> {
    return this.inTenant(() =>
      this.memberships.pageOf({
        search: input.search,
        kind: input.kind,
        cursor: cursorOf(input.cursor, "mbr"),
        limit: limitOf(input.limit),
      }),
    );
  }

  /** Invites `email` to `role`, after the outside-member rule (`TenantMembers.invite`). */
  invite(input: Parameters<TenantMembers["invite"]>[0]): ReturnType<TenantMembers["invite"]> {
    return this.inTenant(async () => {
      refuseMemberRole(input.kind, input.role, this.rules.externalRoles);
      const expiresAt = new Date(this.clock.now().getTime() + this.rules.invitationDays * DAY_MS);
      const invitationId = await this.sent.send(
        { email: input.email.trim(), role: input.role, kind: input.kind },
        expiresAt,
      );
      return { invitationId };
    });
  }

  /** A page of the invitations, newest first (`TenantMembers.invitations`). */
  invitations(
    input: Parameters<TenantMembers["invitations"]>[0],
  ): ReturnType<TenantMembers["invitations"]> {
    return this.inTenant(() =>
      this.sent.pageOf({
        cursor: cursorOf(input.cursor, "inv"),
        limit: limitOf(input.limit),
        now: this.clock.now(),
      }),
    );
  }

  /** Revokes a pending invitation (`TenantMembers.revokeInvitation`). */
  revokeInvitation(invitationId: PublicId<"inv">): Promise<void> {
    return this.inTenant(() => this.sent.revoke(invitationId));
  }

  /** Gives a membership another role (`TenantMembers.changeRole`). */
  changeRole(input: Parameters<TenantMembers["changeRole"]>[0]): Promise<void> {
    return this.inTenant(() =>
      this.memberships.changeRole(input.membershipId, input.role, this.rules.ownerRole, (kind) =>
        refuseMemberRole(kind, input.role, this.rules.externalRoles),
      ),
    );
  }

  /** Ends a membership (`TenantMembers.remove`). */
  remove(membershipId: PublicId<"mbr">): Promise<void> {
    return this.inTenant(() => this.memberships.end(membershipId, this.rules.ownerRole));
  }

  /** Runs `work` only inside a tenant's call; a refusal thrown before it starts rejects the promise. */
  private async inTenant<T>(work: () => Promise<T>): Promise<T> {
    if (ACTIVE_TENANT.getStore() === undefined) throw TenantRequiredError.create();
    return work();
  }
}
