/**
 * Stackra file contract:
 * Purpose: `DecideModerationCaseAction`, `moderation.moderation_case.decide@1`: a staff member decides a case
 *          (dismiss, hide, remove or restore), which sets the item's visibility through the host and closes its
 *          reports.
 * Boundary: L3 with a step-up (a recent second factor), so the panel asks for confirmation and an agent needs approval.
 *           Refused while another staff member's claim is live. The pipeline writes the audit entry; this action adds
 *           the item and the decision (the note stays on the case).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3547.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, ApiArea, AssuranceLevel, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";

import { moderationRulesOf } from "#core/functions/moderation-rules-of.function";
import { ModerationSettings } from "#core/moderation.settings";
import type { ModerationService } from "#core/services/moderation.service";
import { ModerationCasePermissions } from "#node/access/moderation-case.permissions";
import type { DecideModerationCaseInput } from "#node/schemas/decide-moderation-case-input.schema";
import { ModerationCaseView } from "#node/schemas/moderation-case-view.schema";

/**
 * Decides a case as the caller.
 *
 * @example
 * await pipeline.execute(DecideModerationCaseAction, { kind: "photo", id: "pho_1", decision: "hide" }, { actor });
 */
export class DecideModerationCaseAction extends Action({
  key: "moderation_case.decide",
  permission: ModerationCasePermissions.decide,
  area: ApiArea.Admin,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  stepUp: AssuranceLevel.Aal2,
  endpoint: { method: HttpMethod.Post, path: "/admin/moderation/cases/:kind/:id/decision" },
}) {
  /** Works the queue. */
  private readonly moderation: ModerationService;

  /** The claim minutes. */
  private readonly settings: SettingsReader;

  /**
   * @param moderation - works the queue.
   * @param settings - the claim minutes.
   */
  constructor(moderation: ModerationService, settings: SettingsReader) {
    super();
    this.moderation = moderation;
    this.settings = settings;
  }

  /**
   * Decides the case.
   *
   * @throws ModerationCaseNotFoundError or ModerationCaseClaimedError.
   */
  async handle(input: DecideModerationCaseInput, ctx: ActionContext): Promise<ModerationCaseView> {
    const rules = moderationRulesOf(await this.settings.get(ModerationSettings));
    const decided = await this.moderation.decide(
      { kind: input.kind, id: input.id },
      {
        decision: input.decision,
        staffId: ctx.actor.id,
        ...(input.note === undefined ? {} : { note: input.note }),
      },
      rules,
      ctx.now(),
    );
    ctx.audit({ kind: input.kind, id: input.id, decision: input.decision });
    return ModerationCaseView.create({ ...decided });
  }
}
