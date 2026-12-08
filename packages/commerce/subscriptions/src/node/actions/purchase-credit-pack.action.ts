/**
 * Stackra file contract:
 * Purpose: `PurchaseCreditPackAction`, `subscriptions.credit.purchase@1`: the caller buys a credit pack on a hosted
 *          page; the credits are granted when the payment is confirmed.
 * Boundary: the customer is the caller. The host calls `CreditService#grantPurchase` with the reference once the
 *           payments package confirms it; the reference names the pack and the caller, so nothing else is needed.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3541.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import type { CreditService } from "#core/services/credit.service";
import { CreditPermissions } from "#node/access/credit.permissions";
import { HostedPaymentOutput } from "#node/schemas/hosted-payment-output.schema";
import type { PurchaseCreditPackInput } from "#node/schemas/purchase-credit-pack-input.schema";

/**
 * The caller buys a credit pack on a hosted page.
 *
 * @example
 * await pipeline.execute(PurchaseCreditPackAction, input, { actor });
 */
export class PurchaseCreditPackAction extends Action({
  key: "credit.purchase",
  permission: CreditPermissions.purchase,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/app/credits/purchases" },
}) {
  /** Credit packs and balances. */
  private readonly credits: CreditService;

  /**
   * @param credits - credit packs and balances.
   */
  constructor(credits: CreditService) {
    super();
    this.credits = credits;
  }

  /**
   * Runs the call.
   *
   * @throws CreditPackNotFoundError.
   */
  async handle(input: PurchaseCreditPackInput, ctx: ActionContext): Promise<HostedPaymentOutput> {
    const payment = await this.credits.purchase({
      customerId: ctx.actor.id,
      market: input.market,
      packCode: input.packCode,
      returnUrl: input.returnUrl,
      cancelUrl: input.cancelUrl,
      ...(input.locale === undefined ? {} : { locale: input.locale }),
    });
    ctx.audit({ packCode: input.packCode, reference: payment.reference });
    return HostedPaymentOutput.create({ reference: payment.reference, url: payment.url });
  }
}
