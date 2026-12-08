/**
 * Stackra file contract:
 * Purpose: `ChangeSubscriptionPlanAction`, `subscriptions.subscription.change_plan@1`: the caller switches their
 *          subscription to another price from the next renewal.
 * Boundary: the caller's own subscription only (another customer's answers not found). No proration: the current period
 *           stays as paid. Refused while the first or a past-due payment is owed, so an open hosted page always
 *           activates the price it charged.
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
import type { ChangeSubscriptionPlanInput } from "#node/schemas/change-subscription-plan-input.schema";
import type { SubscriptionView } from "#node/schemas/subscription-view.schema";

/**
 * The caller switches their subscription to another price from the next renewal.
 *
 * @example
 * await pipeline.execute(ChangeSubscriptionPlanAction, input, { actor });
 */
export class ChangeSubscriptionPlanAction extends Action({
  key: "subscription.change_plan",
  permission: SubscriptionPermissions.manage,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Put, path: "/app/subscriptions/:subscriptionId/plan" },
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
   * @throws SubscriptionNotFoundError, SubscriptionPriceNotFoundError or SubscriptionStateError.
   */
  async handle(input: ChangeSubscriptionPlanInput, ctx: ActionContext): Promise<SubscriptionView> {
    await ownSubscription(this.subscriptions, input.subscriptionId, ctx.actor.id);
    const changed = await this.subscriptions.changePlan(input.subscriptionId, input.priceId);
    ctx.audit({ subscriptionId: changed.id, priceId: input.priceId });
    const rules = subscriptionRulesOf(await this.settings.get(SubscriptionsSettings));
    return subscriptionViewOf(changed, rules.graceDays, ctx.now());
  }
}
