/**
 * Stackra file contract:
 * Purpose: `ContactRequirementSupportAction`, `requirements.requirement.support@1`: open (or continue) a support conversation tied to one requirement through the bound `SupportDesk`, and record `requirement.support_requested`.
 * Boundary: single aggregate, inline: `RequirementCenterService` does the work in the caller's transaction and scope.
 *           Its permission is `RequirementStatePermissions.work`. The scope is the call's, never input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0098; ADR 0099 (risk); STA-3735.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { ContactRequirementSupportInput } from "#node/schemas/contact-requirement-support-input.schema";
import { ContactRequirementSupportOutput } from "#node/schemas/contact-requirement-support-output.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * Idempotent where repeating means nothing.
 *
 * @example
 * await pipeline.execute(ContactRequirementSupportAction, { requirementId: "duns_number", message: "Help" }, { actor });
 */
export class ContactRequirementSupportAction extends Action({
  key: "requirement.support",
  permission: RequirementStatePermissions.work,
  actors: [ActorKind.User, ActorKind.Agent],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/support" },
}) {
  /** Does the work. */
  private readonly center: RequirementCenterService;

  /**
   * @param center - the Requirements Center's work.
   */
  constructor(center: RequirementCenterService) {
    super();
    this.center = center;
  }

  /** Runs the change for the caller at the call's instant. */
  async handle(
    input: ContactRequirementSupportInput,
    ctx: ActionContext,
  ): Promise<ContactRequirementSupportOutput> {
    return ContactRequirementSupportOutput.create(
      await this.center.contactSupport(input.requirementId, input.message, {
        actorId: ctx.actor.id,
        at: ctx.now(),
      }),
    );
  }
}
