/**
 * Stackra file contract:
 * Purpose: `AttestRequirementAction`, `requirements.requirement.attest@1`: record the member's answer to an attested requirement; the answer lands on the state and in the audit trail.
 * Boundary: single aggregate, inline: `RequirementCenterService` does the work in the caller's transaction and scope.
 *           Its permission is `RequirementStatePermissions.attest` (the gate trusts the answer, so a person confirms it and an agent needs approval). The scope is the call's, never input. Only a person may call it: an agent never attests or completes.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0098; ADR 0099 (risk); STA-3735.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { AttestRequirementInput } from "#node/schemas/attest-requirement-input.schema";
import type { RequirementChange } from "#node/schemas/requirement-change.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * Idempotent where repeating means nothing.
 *
 * @example
 * await pipeline.execute(AttestRequirementAction, { requirementId: "support_url", answer: "https://acme.example/help" }, { actor });
 */
export class AttestRequirementAction extends Action({
  key: "requirement.attest",
  permission: RequirementStatePermissions.attest,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/attest" },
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
  async handle(input: AttestRequirementInput, ctx: ActionContext): Promise<RequirementChange> {
    return this.center.attest(input.requirementId, input.answer, {
      actorId: ctx.actor.id,
      at: ctx.now(),
    });
  }
}
