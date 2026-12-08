/**
 * Stackra file contract:
 * Purpose: `CreditService`, credit packs: a customer buys a pack on a hosted page, the purchase grants its credits
 *          once (keyed by the payment reference) with the pack's expiry, uses spend them once per key from the grants
 *          that expire first, and the balance counts live credits.
 * Boundary: isomorphic, over the `SubscriptionPlans`, `CreditBalances` and `SubscriptionPayments` ports. Money moves
 *           only through `SubscriptionPayments`. A purchase's payment reference names its pack and its buyer
 *           (`crp_<random>:<pack>:<customer>`, written here, never by the caller), so the host's confirmation calls
 *           `grantPurchase(reference)` and grants exactly what was paid for, to who paid; a retried confirmation
 *           grants nothing more. `spend` takes a positive whole number of credits only, so a negative amount can
 *           never add credits.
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

/** The prefix of a credit pack purchase's payment reference. */
const PURCHASE_PREFIX = "crp_";

/**
 * The pack and the buyer a purchase reference names, or null when `reference` is not one `purchase` wrote.
 *
 * @example
 * purchaseOf("crp_0f3a…:credits_100:usr_1"); // { packCode: "credits_100", customerId: "usr_1" }
 */
function purchaseOf(
  reference: string,
): { readonly packCode: string; readonly customerId: string } | null {
  if (!reference.startsWith(PURCHASE_PREFIX)) return null;
  const parts = reference.split(":");
  if (parts.length !== 3) return null;
  const [, pack, customer] = parts;
  if (pack === undefined || customer === undefined || pack === "" || customer === "") return null;
  try {
    return { packCode: decodeURIComponent(pack), customerId: decodeURIComponent(customer) };
  } catch {
    // A malformed escape is not a reference `purchase` wrote.
    return null;
  }
}

/**
 * Sells and spends credits.
 *
 * @example
 * const { url, reference } = await credits.purchase({ customerId, market: "sa", packCode, returnUrl, cancelUrl });
 * await credits.grantPurchase(reference, now); // once the payments package confirms the reference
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
   * Opens the hosted page that buys `packCode`. The payment's reference carries the pack and the buyer (each
   * URI-encoded, so neither can break the `:` separators), so the confirmation needs nothing the caller sends.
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
      reference: `${PURCHASE_PREFIX}${crypto.randomUUID().replaceAll("-", "")}:${encodeURIComponent(
        pack.code,
      )}:${encodeURIComponent(request.customerId)}`,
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
   * Grants the pack a confirmed purchase `reference` paid for, to the customer who paid, once. The host's payments
   * confirmation (webhook or reconcile) calls it with the reference alone, so a client can never name another pack
   * or another customer.
   *
   * @returns false when this reference was granted before.
   * @throws TypeError when `reference` is not one `purchase` wrote; CreditPackNotFoundError when the pack has left
   *         the catalogue since.
   */
  async grantPurchase(reference: string, now: Date): Promise<boolean> {
    const purchase = purchaseOf(reference);
    if (purchase === null) throw new TypeError("Not a credit pack purchase reference");
    return this.grant(purchase.customerId, purchase.packCode, reference, now);
  }

  /**
   * Spends `credits` once per `key`.
   *
   * @returns the live credits left.
   * @throws RangeError when `credits` is not a positive whole number (a negative spend would add credits);
   *         InsufficientCreditsError when the live balance is short (nothing is spent).
   */
  async spend(customerId: string, credits: number, key: string, now: Date): Promise<number> {
    // A zero, fractional or negative amount is a caller bug: a negative one would raise the balance in every driver
    // that subtracts, so it is refused before the port is asked.
    if (!Number.isSafeInteger(credits) || credits < 1)
      throw new RangeError(`Credits to spend must be a positive whole number: ${credits}`);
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
