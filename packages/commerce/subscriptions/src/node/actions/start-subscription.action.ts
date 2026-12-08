/**
 * Stackra file contract:
 * Purpose: `StartSubscriptionAction`, `subscriptions.subscription.start@1`: the caller subscribes to a price: a trial
 *          starts at once, otherwise the answer carries the first payment's page.
 * Boundary: the customer is the caller (`ctx.actor.id`). The subscription is incomplete until the host confirms the
 *           first payment through the payments package and calls `SubscriptionService#paymentSucceeded`.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3541.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import type { SubscriptionService } from "#core/services/subscription.service";
import { SubscriptionPermissions } from "#node/access/subscription.permissions";
import type { StartSubscriptionInput } from "#node/schemas/start-subscription-input.schema";
import { StartSubscriptionOutput } from "#node/schemas/start-subscription-output.schema";

/**
 * The caller subscribes to a price.
 *
 * @example
 * await pipeline.execute(StartSubscriptionAction, input, { actor });
 */
export class StartSubscriptionAction extends Action({
  key: "subscription.start",
  permission: SubscriptionPermissions.manage,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/app/subscriptions" },
}) {
  /** The subscription lifecycle. */
  private readonly subscriptions: SubscriptionService;

  /**
   * @param subscriptions - the subscription lifecycle.
   */
  constructor(subscriptions: SubscriptionService) {
    super();
    this.subscriptions = subscriptions;
  }

  /**
   * Runs the call.
   *
   * @throws SubscriptionPriceNotFoundError.
   */
  async handle(
    input: StartSubscriptionInput,
    ctx: ActionContext,
  ): Promise<StartSubscriptionOutput> {
    const { subscription, payment } = await this.subscriptions.start(
      {
        customerId: ctx.actor.id,
        market: input.market,
        priceId: input.priceId,
        returnUrl: input.returnUrl,
        cancelUrl: input.cancelUrl,
        ...(input.locale === undefined ? {} : { locale: input.locale }),
      },
      ctx.now(),
    );
    ctx.audit({ subscriptionId: subscription.id, priceId: subscription.priceId });
    return StartSubscriptionOutput.create({
      subscriptionId: subscription.id,
      status: subscription.status,
      ...(payment === undefined ? {} : { paymentUrl: payment.url }),
    });
  }
}
