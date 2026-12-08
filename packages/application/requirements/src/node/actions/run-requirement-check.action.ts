/**
 * Stackra file contract:
 * Purpose: `RunRequirementCheckAction`, `requirements.requirement.check@1`: run an automatic requirement's check (connection works, team is the member's, listing names the member) and record it; a pass marks it done.
 * Boundary: single aggregate, inline: `RequirementCenterService` does the work in the caller's transaction and scope.
 *           Its permission is `RequirementStatePermissions.work`. The scope is the call's, never input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0098; ADR 0099 (risk); STA-3735.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { RunRequirementCheckInput } from "#node/schemas/run-requirement-check-input.schema";
import type { RequirementChange } from "#node/schemas/requirement-change.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * Idempotent where repeating means nothing.
 *
 * @example
 * await pipeline.execute(RunRequirementCheckAction, { requirementId: "app_store_connection" }, { actor });
 */
export class RunRequirementCheckAction extends Action({
  key: "requirement.check",
  permission: RequirementStatePermissions.work,
  actors: [ActorKind.User, ActorKind.Agent],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/check" },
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
  async handle(input: RunRequirementCheckInput, ctx: ActionContext): Promise<RequirementChange> {
    return this.center.runCheck(input.requirementId, { actorId: ctx.actor.id, at: ctx.now() });
  }
}
