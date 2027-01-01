/**
 * Stackra file contract:
 * Purpose: `PaymentsSubscriptionPaymentsDriver`, the `payments` driver of `SubscriptionPayments`: hosted pages through
 *          @stackra/payments' `PaymentService#checkout` and renewals through `PaymentService#charge` as
 *          merchant-initiated charges on the saved token, so the Market's payments Connection (Stripe, Tap, Moyasar)
 *          takes the money and nothing here names a provider.
 * Boundary: maps the payment's state onto `RenewalOutcome`: captured or authorised is paid; failed or voided is
 *           failed, as is a decline or a token the customer never agreed to have charged by the merchant; pending,
 *           unknown or a lost answer is pending, so the next sweep charges the same reference and `PaymentService`
 *           looks it up instead of charging twice. A decline keeps its code on the answer (`declineCode`: the
 *           provider's reason code, else the refusal's own code), so the subscription records why it failed; a code
 *           only, never card data.
 * Runtime: isomorphic
 * Governing contract: STA-3541; ADR 0357 (decisions 1 and 2); ADR 0356 (decision 2); ADR 0266.
 */
import { Driver } from "@stackra/container";
import {
  MerchantInitiatedNotAllowedError,
  PaymentDeclinedError,
  type PaymentService,
  PaymentUnknownError,
} from "@stackra/payments";
import { ChargeInitiator, PaymentStatus } from "@stackra/payments/contracts";

import { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";
import { SubscriptionPayments } from "#contracts/ports/subscription-payments.port";
import type { HostedPaymentRequest } from "#contracts/types/hosted-payment-request.type";
import type { HostedPayment } from "#contracts/types/hosted-payment.type";
import type { RenewalAnswer } from "#contracts/types/renewal-answer.type";
import type { RenewalCharge } from "#contracts/types/renewal-charge.type";

/** The payment states a renewal counts as paid. */
const PAID: ReadonlySet<PaymentStatus> = new Set([
  PaymentStatus.Captured,
  PaymentStatus.Authorized,
]);

/** The payment states a renewal counts as failed. */
const FAILED: ReadonlySet<PaymentStatus> = new Set([PaymentStatus.Failed, PaymentStatus.Voided]);

/**
 * Takes subscription money through the payments package.
 *
 * @example
 * const driver = new PaymentsSubscriptionPaymentsDriver(paymentService);
 * const answer = await driver.renew({ reference, amount, method, description: "pro" });
 */
export class PaymentsSubscriptionPaymentsDriver extends Driver(SubscriptionPayments) {
  /** The payments engine. */
  private readonly payments: PaymentService;

  /**
   * @param payments - the payments engine.
   */
  constructor(payments: PaymentService) {
    super();
    this.payments = payments;
  }

  /** Opens a hosted checkout. */
  async checkout(request: HostedPaymentRequest): Promise<HostedPayment> {
    const session = await this.payments.checkout(request.market, {
      reference: request.reference,
      amount: request.amount,
      description: request.description,
      returnUrl: request.returnUrl,
      cancelUrl: request.cancelUrl,
      saveMethod: request.saveMethod,
      ...(request.locale === undefined ? {} : { locale: request.locale }),
    });
    return { reference: request.reference, url: session.url };
  }

  /** Charges a period as the merchant. */
  async renew(charge: RenewalCharge): Promise<RenewalAnswer> {
    try {
      const record = await this.payments.charge({
        reference: charge.reference,
        method: charge.method,
        amount: charge.amount,
        initiator: ChargeInitiator.Merchant,
        description: charge.description,
      });
      const outcome = PAID.has(record.status)
        ? RenewalOutcome.Paid
        : FAILED.has(record.status)
          ? RenewalOutcome.Failed
          : RenewalOutcome.Pending;
      return { outcome, ...(record.method === undefined ? {} : { method: record.method }) };
    } catch (error) {
      if (error instanceof PaymentUnknownError) return { outcome: RenewalOutcome.Pending };
      if (error instanceof PaymentDeclinedError)
        return { outcome: RenewalOutcome.Failed, declineCode: error.providerCode ?? error.code };
      if (error instanceof MerchantInitiatedNotAllowedError)
        return { outcome: RenewalOutcome.Failed, declineCode: error.code };
      throw error;
    }
  }
}
