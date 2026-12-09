/**
 * Stackra file contract:
 * Purpose: `AdmitWaitlistEntryAction`, `identity.waitlist_entry.admit@1`: lets a waiting entry sign up (STA-3546);
 *          the Admit button on the waitlist page's rows, its View page and its bulk bar.
 * Boundary: single aggregate, inline, in the admin area. Its permission is `WaitlistEntryPermissions.admit` (L3, so the
 *           panel asks a person to confirm, a person steps up to AAL2, and an agent calls the tool only with approval). The entry is read in the
 *           caller's owner only (the table's policy), so another tenant's id is `NotFoundError`. Admitting an
 *           admitted entry changes and records nothing; a change records `waitlist_entry.admitted`, which a
 *           notifications listener turns into the "you can sign up now" message. The admitter is the actor's id,
 *           never input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0305 (rule 28); ADR 0098; ADR 0099 (risk); STA-3546.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, AssuranceLevel } from "@stackra/contracts";

import { WaitlistEntryPermissions } from "#node/access/waitlist-entry.permissions";
import { waitlistEntryOutputOf } from "#node/functions/waitlist-entry-output-of.function";
import type { AdmitWaitlistEntryInput } from "#node/schemas/admit-waitlist-entry-input.schema";
import type { WaitlistEntryOutput } from "#node/schemas/waitlist-entry-output.schema";
import type { WaitlistService } from "#node/services/waitlist.service";

/**
 * Idempotent: admitting an admitted entry answers it unchanged.
 *
 * @example
 * await pipeline.execute(AdmitWaitlistEntryAction, { entryId }, { actor });
 */
export class AdmitWaitlistEntryAction extends Action({
  key: "waitlist_entry.admit",
  permission: WaitlistEntryPermissions.admit,
  actors: [ActorKind.User, ActorKind.Agent],
  idempotency: Idempotency.Optional,
  stepUp: AssuranceLevel.Aal2,
  // reason: an agent may admit people for an admin; L3, so only with a person's approval
  tool: true,
}) {
  /** Loads the entry and admits it. */
  private readonly waitlist: WaitlistService;

  /**
   * @param waitlist - loads the entry and admits it.
   */
  constructor(waitlist: WaitlistService) {
    super();
    this.waitlist = waitlist;
  }

  /**
   * Loads the entry in the caller's owner, authorizes against it and admits it at the call's instant.
   *
   * @throws NotFoundError when no entry has this id in the caller's owner; a `forbidden` refusal when a record check
   *         denies.
   */
  async handle(input: AdmitWaitlistEntryInput, ctx: ActionContext): Promise<WaitlistEntryOutput> {
    const entry = await this.waitlist.findOneOrFail({ id: input.entryId });
    await ctx.authorize(entry);
    await this.waitlist.admit(entry, ctx.actor.id, ctx.now());
    return waitlistEntryOutputOf(entry);
  }
}
