/**
 * Stackra file contract:
 * Purpose: `ClaimModerationCaseAction`, `moderation.moderation_case.claim@1`: a staff member takes a case, so others
 *          see it is being worked on.
 * Boundary: refused while another staff member's claim is live (`ModerationCaseClaimedError`); a lapsed claim is
 *           taken over. Claiming one's own case again renews it.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); STA-3547 (the staff moderation queue).
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, ApiArea, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";

import { moderationRulesOf } from "#core/functions/moderation-rules-of.function";
import { ModerationSettings } from "#core/moderation.settings";
import type { ModerationService } from "#core/services/moderation.service";
import { ModerationCasePermissions } from "#node/access/moderation-case.permissions";
import type { ModerationCaseInput } from "#node/schemas/moderation-case-input.schema";
import { ModerationCaseView } from "#node/schemas/moderation-case-view.schema";

/**
 * Claims a case for the caller.
 *
 * @example
 * await pipeline.execute(ClaimModerationCaseAction, { kind: "photo", id: "pho_1" }, { actor });
 */
export class ClaimModerationCaseAction extends Action({
  key: "moderation_case.claim",
  permission: ModerationCasePermissions.claim,
  area: ApiArea.Admin,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/admin/moderation/cases/:kind/:id/claim" },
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
   * Claims the case.
   *
   * @throws ModerationCaseNotFoundError or ModerationCaseClaimedError.
   */
  async handle(input: ModerationCaseInput, ctx: ActionContext): Promise<ModerationCaseView> {
    const rules = moderationRulesOf(await this.settings.get(ModerationSettings));
    const claimed = await this.moderation.claim(
      { kind: input.kind, id: input.id },
      ctx.actor.id,
      rules,
      ctx.now(),
    );
    return ModerationCaseView.create({ ...claimed });
  }
}
