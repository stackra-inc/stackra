/**
 * Stackra file contract:
 * Purpose: the `SubscriptionPayments` port: how subscriptions and credit packs take money: a hosted checkout (the
 *          first payment, a past-due payment, a credit pack) and a merchant-initiated renewal charge on a saved
 *          method.
 * Boundary: an abstract class that is its own token. The `payments` driver (`PaymentsSubscriptionPaymentsDriver`) goes
 *           through @stackra/payments' `PaymentService`, so the provider (Stripe, Tap, Moyasar) is the Market's
 *           payments Connection and nothing here names one. A renewal with a reference already charged returns that
 *           charge's answer.
 * Runtime: isomorphic
 * Governing contract: STA-3541; ADR 0357 (the payments gateways); ADR 0356 (provider per tenant and Market).
 */
import { Port } from "@stackra/contracts";

import type { HostedPaymentRequest } from "#contracts/types/hosted-payment-request.type";
import type { HostedPayment } from "#contracts/types/hosted-payment.type";
import type { RenewalAnswer } from "#contracts/types/renewal-answer.type";
import type { RenewalCharge } from "#contracts/types/renewal-charge.type";

/**
 * Takes subscription money.
 *
 * @example
 * const answer = await payments.renew({ reference, amount, method, description });
 */
export abstract class SubscriptionPayments extends Port {
  /** Opens a hosted page for `request`. */
  abstract checkout(request: HostedPaymentRequest): Promise<HostedPayment>;

  /** Charges a period on the saved method, as the merchant. */
  abstract renew(charge: RenewalCharge): Promise<RenewalAnswer>;
}
