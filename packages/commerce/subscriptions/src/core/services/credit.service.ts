/**
 * Stackra file contract:
 * Purpose: `CreditService`, credit packs: a customer buys a pack on a hosted page, the purchase grants its credits
 *          once (keyed by the payment reference) with the pack's expiry, uses spend them once per key from the grants
 *          that expire first, and the balance counts live credits.
 * Boundary: isomorphic, over the `SubscriptionPlans`, `CreditBalances` and `SubscriptionPayments` ports. Money moves
 *           only through `SubscriptionPayments`; the host calls `grant` when the payments package confirms the
 *           purchase's reference (a retried confirmation grants nothing more).
 * Runtime: isomorphic
 * Governing contract: STA-3541 (credit packs).
 */
import { Service } from "@stackra/container";

import type { CreditBalances } from "#contracts/ports/credit-balances.port";
import type { SubscriptionPayments } from "#contracts/ports/subscription-payments.port";
import type { SubscriptionPlans } from "#contracts/ports/subscription-plans.port";
import type { CreditGrant } from "#contracts/types/credit-grant.type";
import type { CreditPack } from "#contracts/types/credit-pack.type";
import type { HostedPayment } from "#contracts/types/hosted-payment.type";
import { CreditPackNotFoundError } from "#core/errors/credit-pack-not-found.error";
import { InsufficientCreditsError } from "#core/errors/insufficient-credits.error";

/**
 * Sells and spends credits.
 *
 * @example
 * const { url, reference } = await credits.purchase({ customerId, market: "sa", packCode, returnUrl, cancelUrl });
 * await credits.grant(customerId, packCode, reference, now); // once the payment is confirmed
 */
export class CreditService extends Service {
  /** The prices and packs. */
  private readonly plans: SubscriptionPlans;

  /** Where credits are kept. */
  private readonly balances: CreditBalances;

  /** Takes the money. */
  private readonly payments: SubscriptionPayments;

  /**
   * @param plans - the catalogue.
   * @param balances - where credits are kept.
   * @param payments - takes the money.
   */
  constructor(plans: SubscriptionPlans, balances: CreditBalances, payments: SubscriptionPayments) {
    super();
    this.plans = plans;
    this.balances = balances;
    this.payments = payments;
  }

  /**
   * Opens the hosted page that buys `packCode`.
   *
   * @throws CreditPackNotFoundError.
   */
  async purchase(request: {
    readonly customerId: string;
    readonly market: string;
    readonly packCode: string;
    readonly returnUrl: string;
    readonly cancelUrl: string;
    readonly locale?: string;
  }): Promise<HostedPayment> {
    const pack = await this.requirePack(request.packCode);
    return this.payments.checkout({
      reference: `crp_${crypto.randomUUID().replaceAll("-", "")}`,
      market: request.market,
      amount: pack.price,
      description: pack.code,
      saveMethod: false,
      returnUrl: request.returnUrl,
      cancelUrl: request.cancelUrl,
      ...(request.locale === undefined ? {} : { locale: request.locale }),
    });
  }

  /**
   * Grants the credits of `packCode` for the confirmed payment `reference`, once.
   *
   * @returns false when this reference was granted before.
   * @throws CreditPackNotFoundError.
   */
  async grant(
    customerId: string,
    packCode: string,
    reference: string,
    now: Date,
  ): Promise<boolean> {
    const pack = await this.requirePack(packCode);
    const grant: CreditGrant = {
      id: reference,
      customerId,
      packCode: pack.code,
      credits: pack.credits,
      remaining: pack.credits,
      grantedAt: now,
      ...(pack.expiresInDays > 0
        ? { expiresAt: new Date(now.getTime() + pack.expiresInDays * 86_400_000) }
        : {}),
    };
    return this.balances.grant(grant);
  }

  /**
   * Spends `credits` once per `key`.
   *
   * @returns the live credits left.
   * @throws InsufficientCreditsError when the live balance is short (nothing is spent).
   */
  async spend(customerId: string, credits: number, key: string, now: Date): Promise<number> {
    const left = await this.balances.spend(customerId, credits, key, now);
    if (left === null)
      throw InsufficientCreditsError.create({
        available: await this.balance(customerId, now),
        requested: credits,
      });
    return left;
  }

  /** The customer's live credits at `now`. */
  async balance(customerId: string, now: Date): Promise<number> {
    let total = 0;
    for (const grant of await this.balances.live(customerId, now)) total += grant.remaining;
    return total;
  }

  /**
   * The pack with code `code`.
   *
   * @throws CreditPackNotFoundError.
   */
  private async requirePack(code: string): Promise<CreditPack> {
    const pack = await this.plans.creditPack(code);
    if (pack === null) throw CreditPackNotFoundError.create();
    return pack;
  }
}
