/**
 * Stackra file contract:
 * Purpose: `FakeSubscriptionPayments`, a `SubscriptionPayments` for consumers' tests: records the hosted pages opened
 *          and the renewals charged, and answers each renewal from a queue of outcomes (paid when the queue is empty).
 * Boundary: test support only; never bound in production. A repeated reference answers what it answered first, as the
 *           payments package does.
 * Runtime: isomorphic
 * Governing contract: ADR 0269 (tests import @stackra/testing); STA-3541.
 */
import { Driver } from "@stackra/container";

import { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";
import { SubscriptionPayments } from "#contracts/ports/subscription-payments.port";
import type { HostedPaymentRequest } from "#contracts/types/hosted-payment-request.type";
import type { HostedPayment } from "#contracts/types/hosted-payment.type";
import type { RenewalAnswer } from "#contracts/types/renewal-answer.type";
import type { RenewalCharge } from "#contracts/types/renewal-charge.type";

/**
 * Records every payment.
 *
 * @example
 * const payments = new FakeSubscriptionPayments();
 * payments.next(RenewalOutcome.Failed, RenewalOutcome.Paid);
 */
export class FakeSubscriptionPayments extends Driver(SubscriptionPayments) {
  /** The hosted pages opened, in order. */
  readonly checkouts: HostedPaymentRequest[] = [];

  /** The renewals charged, in order (a repeated reference once). */
  readonly renewals: RenewalCharge[] = [];

  /** The outcomes the next renewals answer. */
  private readonly queue: RenewalOutcome[] = [];

  /** Answers by reference. */
  private readonly answers = new Map<string, RenewalAnswer>();

  /** Queues the outcomes of the next renewals. */
  next(...outcomes: RenewalOutcome[]): void {
    this.queue.push(...outcomes);
  }

  /** Records a hosted page. */
  async checkout(request: HostedPaymentRequest): Promise<HostedPayment> {
    this.checkouts.push(request);
    return { reference: request.reference, url: `https://pay.example.test/${request.reference}` };
  }

  /** Answers a renewal. */
  async renew(charge: RenewalCharge): Promise<RenewalAnswer> {
    const known = this.answers.get(charge.reference);
    if (known !== undefined && known.outcome !== RenewalOutcome.Pending) return known;
    this.renewals.push(charge);
    const answer = { outcome: this.queue.shift() ?? RenewalOutcome.Paid };
    this.answers.set(charge.reference, answer);
    return answer;
  }
}
