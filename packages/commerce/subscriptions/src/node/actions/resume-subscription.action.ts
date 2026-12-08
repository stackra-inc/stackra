/**
 * Stackra file contract:
 * Purpose: `ResumeSubscriptionAction`, `subscriptions.subscription.resume@1`: the caller undoes a cancellation at the
 *          period's end, or resumes a paused subscription.
 * Boundary: the caller's own subscription only.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3541.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";

import { subscriptionRulesOf } from "#core/functions/subscription-rules-of.function";
import type { SubscriptionService } from "#core/services/subscription.service";
import { SubscriptionsSettings } from "#core/subscriptions.settings";
import { SubscriptionPermissions } from "#node/access/subscription.permissions";
import { ownSubscription } from "#node/functions/own-subscription.function";
import { subscriptionViewOf } from "#node/functions/subscription-view-of.function";
import type { SubscriptionIdInput } from "#node/schemas/subscription-id-input.schema";
import type { SubscriptionView } from "#node/schemas/subscription-view.schema";

/**
 * The caller undoes a cancellation at the period's end, or resumes a paused subscription.
 *
 * @example
 * await pipeline.execute(ResumeSubscriptionAction, input, { actor });
 */
export class ResumeSubscriptionAction extends Action({
  key: "subscription.resume",
  permission: SubscriptionPermissions.manage,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/app/subscriptions/:subscriptionId/resume" },
}) {
  /** The subscription lifecycle. */
  private readonly subscriptions: SubscriptionService;

  /** The grace and dunning days. */
  private readonly settings: SettingsReader;

  /**
   * @param subscriptions - the subscription lifecycle.
   * @param settings - the grace and dunning days.
   */
  constructor(subscriptions: SubscriptionService, settings: SettingsReader) {
    super();
    this.subscriptions = subscriptions;
    this.settings = settings;
  }

  /**
   * Runs the call.
   *
   * @throws SubscriptionNotFoundError or SubscriptionStateError.
   */
  async handle(input: SubscriptionIdInput, ctx: ActionContext): Promise<SubscriptionView> {
    await ownSubscription(this.subscriptions, input.subscriptionId, ctx.actor.id);
    const resumed = await this.subscriptions.resume(input.subscriptionId, ctx.now());
    ctx.audit({ subscriptionId: resumed.id });
    const rules = subscriptionRulesOf(await this.settings.get(SubscriptionsSettings));
    return subscriptionViewOf(resumed, rules.graceDays, ctx.now());
  }
}
