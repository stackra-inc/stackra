/**
 * Stackra file contract:
 * Purpose: `SubscriptionsQuery`, `subscriptions.subscription.list`: the caller's subscriptions that have not ended,
 *          newest first, each with whether it grants access now: the read side of the customer portal.
 * Boundary: the caller's own only; the saved payment token is never in the answer.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 16 and 21); STA-3541 (the customer portal).
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";

import { subscriptionRulesOf } from "#core/functions/subscription-rules-of.function";
import type { SubscriptionService } from "#core/services/subscription.service";
import { SubscriptionsSettings } from "#core/subscriptions.settings";
import { SubscriptionPermissions } from "#node/access/subscription.permissions";
import { subscriptionViewOf } from "#node/functions/subscription-view-of.function";
import type { SubscriptionsInput } from "#node/schemas/subscriptions-input.schema";
import { SubscriptionsView } from "#node/schemas/subscriptions-view.schema";

/**
 * Lists the caller's subscriptions.
 *
 * @example
 * const { subscriptions } = await pipeline.execute(SubscriptionsQuery, {}, { actor });
 */
export class SubscriptionsQuery extends Query({
  key: "subscription.list",
  permission: SubscriptionPermissions.read,
  actors: [ActorKind.User],
  endpoint: { method: HttpMethod.Get, path: "/app/subscriptions" },
}) {
  /** The subscription lifecycle. */
  private readonly subscriptions: SubscriptionService;

  /** The grace days. */
  private readonly settings: SettingsReader;

  /**
   * @param subscriptions - the subscription lifecycle.
   * @param settings - the grace days.
   */
  constructor(subscriptions: SubscriptionService, settings: SettingsReader) {
    super();
    this.subscriptions = subscriptions;
    this.settings = settings;
  }

  /** The caller's subscriptions. */
  async handle(_input: SubscriptionsInput, ctx: QueryContext): Promise<SubscriptionsView> {
    const { graceDays } = subscriptionRulesOf(await this.settings.get(SubscriptionsSettings));
    const now = ctx.now();
    const own = await this.subscriptions.ofCustomer(ctx.actor.id);
    return SubscriptionsView.create({
      subscriptions: own.map((subscription) => ({
        ...subscriptionViewOf(subscription, graceDays, now),
      })),
    });
  }
}
