/**
 * Stackra file contract:
 * Purpose: `MarkRequirementWaitingAction`, `requirements.requirement.wait@1`: mark a requirement as waiting on the store, with the member's note.
 * Boundary: single aggregate, inline: `RequirementCenterService` does the work in the caller's transaction and scope.
 *           Its permission is `RequirementStatePermissions.work`. The scope is the call's, never input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0098; ADR 0099 (risk); STA-3735.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { MarkRequirementWaitingInput } from "#node/schemas/mark-requirement-waiting-input.schema";
import type { RequirementChange } from "#node/schemas/requirement-change.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * Idempotent where repeating means nothing.
 *
 * @example
 * await pipeline.execute(MarkRequirementWaitingAction, { requirementId: "apple_org_enrolment", note: null }, { actor });
 */
export class MarkRequirementWaitingAction extends Action({
  key: "requirement.wait",
  permission: RequirementStatePermissions.work,
  actors: [ActorKind.User, ActorKind.Agent],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/waiting" },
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
  async handle(input: MarkRequirementWaitingInput, ctx: ActionContext): Promise<RequirementChange> {
    return this.center.markWaiting(input.requirementId, input.note, {
      actorId: ctx.actor.id,
      at: ctx.now(),
    });
  }
}
