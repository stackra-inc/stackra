/**
 * Stackra file contract:
 * Purpose: `InviteToSignupAction`, `identity.waitlist_entry.invite@1`: lets an email sign up without waiting
 *          (STA-3546); the waitlist page's create form, and the way people get in while sign-up is `invite_only`.
 * Boundary: single aggregate, inline, in the admin area, in the caller's owner. Its permission is
 *           `WaitlistEntryPermissions.invite` (L3, confirmed by a person at AAL2; an agent only with approval). An
 *           email with no entry gets one, invited and admitted at once; a waiting entry is admitted as an invitation;
 *           an admitted entry is answered unchanged. A change records `waitlist_entry.admitted` (`invited: true`), which a
 *           notifications listener turns into the invitation message. It works in every mode, so an admin can line
 *           people up before closing or opening sign-up. The inviter is the actor's id, never input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0305 (rule 28); ADR 0098; ADR 0099 (risk); STA-3546.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, AssuranceLevel } from "@stackra/contracts";

import { WaitlistEntryPermissions } from "#node/access/waitlist-entry.permissions";
import { waitlistEntryOutputOf } from "#node/functions/waitlist-entry-output-of.function";
import type { InviteToSignupInput } from "#node/schemas/invite-to-signup-input.schema";
import type { WaitlistEntryOutput } from "#node/schemas/waitlist-entry-output.schema";
import type { WaitlistService } from "#node/services/waitlist.service";

/**
 * Idempotent: inviting an admitted email answers its entry unchanged.
 *
 * @example
 * await pipeline.execute(InviteToSignupAction, { email: "rana@example.com" }, { actor });
 */
export class InviteToSignupAction extends Action({
  key: "waitlist_entry.invite",
  permission: WaitlistEntryPermissions.invite,
  actors: [ActorKind.User, ActorKind.Agent],
  idempotency: Idempotency.Optional,
  stepUp: AssuranceLevel.Aal2,
  // reason: an agent may invite people for an admin; L3, so only with a person's approval
  tool: true,
}) {
  /** Finds or makes the entry and admits it as an invitation. */
  private readonly waitlist: WaitlistService;

  /**
   * @param waitlist - finds or makes the entry and admits it as an invitation.
   */
  constructor(waitlist: WaitlistService) {
    super();
    this.waitlist = waitlist;
  }

  /** Invites the email at the call's instant, in the caller's owner. */
  async handle(input: InviteToSignupInput, ctx: ActionContext): Promise<WaitlistEntryOutput> {
    const entry = await this.waitlist.invite(input.email, ctx.actor.id, ctx.now());
    return waitlistEntryOutputOf(entry);
  }
}
