/**
 * Stackra file contract:
 * Purpose: `CompleteRequirementAction`, `requirements.requirement.complete@1`: mark a requirement done (an attested one needs its answer, an automatic one a passed check).
 * Boundary: single aggregate, inline: `RequirementCenterService` does the work in the caller's transaction and scope.
 *           Its permission is `RequirementStatePermissions.attest` (L2: done is what the publishing gate trusts). The scope is the call's, never input. Only a person may call it: an agent never attests or completes.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0098; ADR 0099 (risk); STA-3735.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { CompleteRequirementInput } from "#node/schemas/complete-requirement-input.schema";
import type { RequirementChange } from "#node/schemas/requirement-change.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * Idempotent where repeating means nothing.
 *
 * @example
 * await pipeline.execute(CompleteRequirementAction, { requirementId: "age_rating" }, { actor });
 */
export class CompleteRequirementAction extends Action({
  key: "requirement.complete",
  permission: RequirementStatePermissions.attest,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/complete" },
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
  async handle(input: CompleteRequirementInput, ctx: ActionContext): Promise<RequirementChange> {
    return this.center.complete(input.requirementId, { actorId: ctx.actor.id, at: ctx.now() });
  }
}
