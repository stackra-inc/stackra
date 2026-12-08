/**
 * Stackra file contract:
 * Purpose: `StartRequirementAction`, `requirements.requirement.start@1`: start a requirement (or resume one waiting on the store).
 * Boundary: single aggregate, inline: `RequirementCenterService` does the work in the caller's transaction and scope.
 *           Its permission is `RequirementStatePermissions.work`. The scope is the call's, never input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0098; ADR 0099 (risk); STA-3735.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { StartRequirementInput } from "#node/schemas/start-requirement-input.schema";
import type { RequirementChange } from "#node/schemas/requirement-change.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * Idempotent where repeating means nothing.
 *
 * @example
 * await pipeline.execute(StartRequirementAction, { requirementId: "duns_number" }, { actor });
 */
export class StartRequirementAction extends Action({
  key: "requirement.start",
  permission: RequirementStatePermissions.work,
  actors: [ActorKind.User, ActorKind.Agent],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/start" },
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
  async handle(input: StartRequirementInput, ctx: ActionContext): Promise<RequirementChange> {
    return this.center.start(input.requirementId, { actorId: ctx.actor.id, at: ctx.now() });
  }
}
