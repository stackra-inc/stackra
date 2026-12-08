/**
 * Stackra file contract:
 * Purpose: `PostgresTenantSharesDriver`, the `postgres` driver of `TenantShares`: cross-tenant shares in
 *          `tenancy.share_parties`, one copy per party, through `SharePartyService`, written together.
 * Boundary: acts for the running call's tenant only: outside one it refuses (`tenant_required`); a share the tenant is
 *           not a party to, a list of another tenant's, and a new share from anyone but its proposer are refused
 *           (`tenant_scope_mismatch`) before any write; a share naming one tenant twice, or whose fixed terms differ
 *           from the stored copy, is refused (`share_transition_invalid`). A save locks the proposer's copy, then the
 *           receiver's, each in its own tenant's isolation, then judges the move against the locked copy
 *           (`shareMoveAllowed`): only the receiver accepts or declines, a party revokes in its own name only, and a
 *           move the stored state no longer allows is refused (`share_transition_invalid`), so of two concurrent
 *           saves the second is judged against the first's result and both copies stay alike; it then writes both.
 *           Crossing into the other party's isolation is this store's alone: the share is the consented crossing
 *           (ADR 0343 decision 1), and only the moves that party may make change state there. Reads see the
 *           tenant's own copies only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 3 and 6, second slice); ADR 0343 (decisions 1, 5 and 7); ADR 0239; ADR
 *                     0495 (one isolation context per unit of work).
 */
import { Driver } from "@stackra/container";
import { ActorKind, type PublicId } from "@stackra/contracts";

import { ShareTransitionInvalidError } from "#core/errors/share-transition-invalid.error";
import { TenantScopeMismatchError } from "#core/errors/tenant-scope-mismatch.error";
import { TenantShares } from "#core/ports/tenant-shares.port";
import type { TenantShare } from "#core/types/tenant-share.type";
import { runningTenant } from "#node/functions/running-tenant.function";
import { shareMoveAllowed } from "#node/functions/share-move-allowed.function";
import type { SharePartyService } from "#node/services/share-party.service";
import type { TenantIsolationService } from "#node/services/tenant-isolation.service";

/** The system principal that writes a party's copy in that party's isolation. */
const SHARES_PRINCIPAL = "sys_tenant_shares" as PublicId;

/**
 * Cross-tenant shares in Postgres, one copy per party.
 * @example
 * await tenancy.withTenant(firmActor, () => new TenantShareService(store, transfers, clock).propose(proposal));
 */
export class PostgresTenantSharesDriver extends Driver(TenantShares) {
  /** The copy rows. */
  private readonly parties: SharePartyService;

  /** Enters each party's isolation. */
  private readonly isolation: TenantIsolationService;

  /**
   * @param parties - the model service over `tenancy.share_parties`.
   * @param isolation - the tenant isolation, which runs a copy's write in its party's tenant.
   */
  constructor(parties: SharePartyService, isolation: TenantIsolationService) {
    super();
    this.parties = parties;
    this.isolation = isolation;
  }

  /**
   * Records `share` in both parties' copies, replacing their state (`TenantShares.save`).
   * @throws TenantRequiredError outside a tenant's call.
   * @throws TenantScopeMismatchError when the tenant is not a party, or a new share is not its proposer's.
   * @throws ShareTransitionInvalidError when the share names one tenant twice, its fixed terms changed, or the tenant
   *         may not make the move from the stored state (`shareMoveAllowed`).
   */
  async save(share: TenantShare): Promise<void> {
    const tenant = runningTenant();
    if (share.proposer === share.receiver) throw ShareTransitionInvalidError.create();
    if (tenant !== share.proposer && tenant !== share.receiver)
      throw TenantScopeMismatchError.create();
    // one order for every writer: the proposer's copy, then the receiver's
    await this.asParty(share.proposer, () => this.parties.lockCopy(share.id));
    await this.asParty(share.receiver, () => this.parties.lockCopy(share.id));
    const own = await this.parties.copyOf(share.id);
    if (own === undefined && tenant !== share.proposer) throw TenantScopeMismatchError.create();
    // judged against the locked copy, so a party never makes the other's move in that party's copy
    if (!shareMoveAllowed(own, share, tenant)) throw ShareTransitionInvalidError.create();
    await this.asParty(share.proposer, () => this.parties.put(share));
    await this.asParty(share.receiver, () => this.parties.put(share));
  }

  /**
   * The tenant's copy of share `id`, or `undefined` (`TenantShares.get`).
   * @throws TenantRequiredError outside a tenant's call.
   */
  async get(id: PublicId<"shr">): Promise<TenantShare | undefined> {
    runningTenant();
    return this.parties.copyOf(id);
  }

  /**
   * Every share `tenant` is a party to (`TenantShares.list`).
   * @throws TenantRequiredError outside a tenant's call.
   * @throws TenantScopeMismatchError when `tenant` is not the running call's.
   */
  async list(tenant: PublicId<"scp">): Promise<readonly TenantShare[]> {
    if (tenant !== runningTenant()) throw TenantScopeMismatchError.create();
    return this.parties.listCopies();
  }

  /** Runs `work` in `tenant`'s isolation, as this store's system principal. */
  private asParty<T>(tenant: PublicId<"scp">, work: () => Promise<T>): Promise<T> {
    return this.isolation.withTenant(
      { kind: ActorKind.System, id: SHARES_PRINCIPAL, scopeId: tenant },
      work,
    );
  }
}
