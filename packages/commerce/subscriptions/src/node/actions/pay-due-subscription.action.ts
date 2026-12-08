/**
 * Stackra file contract:
 * Purpose: `PayDueSubscriptionAction`, `subscriptions.subscription.pay_due@1`: the caller pays a past-due (or never
 *          paid) subscription on a hosted page, with a new card if they like.
 * Boundary: the caller's own subscription only; the hosted page saves the method for the next renewals.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3541.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import type { SubscriptionService } from "#core/services/subscription.service";
import { SubscriptionPermissions } from "#node/access/subscription.permissions";
import { ownSubscription } from "#node/functions/own-subscription.function";
import { HostedPaymentOutput } from "#node/schemas/hosted-payment-output.schema";
import type { PayDueSubscriptionInput } from "#node/schemas/pay-due-subscription-input.schema";

/**
 * The caller pays a past-due (or never paid) subscription on a hosted page, with a new card if they like.
 *
 * @example
 * await pipeline.execute(PayDueSubscriptionAction, input, { actor });
 */
export class PayDueSubscriptionAction extends Action({
  key: "subscription.pay_due",
  permission: SubscriptionPermissions.manage,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/app/subscriptions/:subscriptionId/payment" },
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
   * @throws SubscriptionNotFoundError or SubscriptionStateError.
   */
  async handle(input: PayDueSubscriptionInput, ctx: ActionContext): Promise<HostedPaymentOutput> {
    await ownSubscription(this.subscriptions, input.subscriptionId, ctx.actor.id);
    const payment = await this.subscriptions.payDue(
      input.subscriptionId,
      {
        returnUrl: input.returnUrl,
        cancelUrl: input.cancelUrl,
        ...(input.locale === undefined ? {} : { locale: input.locale }),
      },
      ctx.now(),
    );
    ctx.audit({ subscriptionId: input.subscriptionId, reference: payment.reference });
    return HostedPaymentOutput.create({ reference: payment.reference, url: payment.url });
  }
}
