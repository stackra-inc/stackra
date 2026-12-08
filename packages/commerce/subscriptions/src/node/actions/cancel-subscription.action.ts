/**
 * Stackra file contract:
 * Purpose: `CancelSubscriptionAction`, `subscriptions.subscription.cancel@1`: the caller cancels their subscription at
 *          the period's end (keeping access to it) or now.
 * Boundary: the caller's own subscription only. Canceling a canceled subscription changes nothing.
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
import type { CancelSubscriptionInput } from "#node/schemas/cancel-subscription-input.schema";
import type { SubscriptionView } from "#node/schemas/subscription-view.schema";

/**
 * The caller cancels their subscription at the period's end (keeping access to it) or now.
 *
 * @example
 * await pipeline.execute(CancelSubscriptionAction, input, { actor });
 */
export class CancelSubscriptionAction extends Action({
  key: "subscription.cancel",
  permission: SubscriptionPermissions.manage,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/app/subscriptions/:subscriptionId/cancel" },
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
   * @throws SubscriptionNotFoundError.
   */
  async handle(input: CancelSubscriptionInput, ctx: ActionContext): Promise<SubscriptionView> {
    await ownSubscription(this.subscriptions, input.subscriptionId, ctx.actor.id);
    const canceled = await this.subscriptions.cancel(
      input.subscriptionId,
      input.atPeriodEnd,
      ctx.now(),
    );
    ctx.audit({ subscriptionId: canceled.id, atPeriodEnd: input.atPeriodEnd });
    const rules = subscriptionRulesOf(await this.settings.get(SubscriptionsSettings));
    return subscriptionViewOf(canceled, rules.graceDays, ctx.now());
  }
}
