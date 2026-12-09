/**
 * Stackra file contract:
 * Purpose: unit tests of `PaymentsSubscriptionPaymentsDriver`: a hosted page goes through `PaymentService#checkout`
 *          with the Market, and a renewal is a merchant-initiated `PaymentService#charge` whose state maps onto paid,
 *          failed or pending (a lost answer pending, a decline failed with its decline code kept, STA-3961).
 * Boundary: test only; `PaymentService` is a stand-in that records its calls.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3541.
 */
import { Money } from "@stackra/money";
import {
  MerchantInitiatedNotAllowedError,
  PaymentDeclinedError,
  type PaymentService,
  PaymentUnknownError,
} from "@stackra/payments";
import { ChargeInitiator, PaymentStatus, type SavedMethod } from "@stackra/payments/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";
import { PaymentsSubscriptionPaymentsDriver } from "#core/drivers/payments-subscription-payments.driver";

const card: SavedMethod = {
  provider: "stripe",
  connectionId: "con_1",
  token: "pm_1",
  merchantInitiated: true,
};
const amount = Money.ofMinor(9900, "SAR");

/** A payments stand-in answering `charge` from `answer`. */
function stand(answer: () => Promise<{ status: PaymentStatus; method?: SavedMethod }>) {
  const calls: unknown[][] = [];
  const service = {
    checkout: async (...args: unknown[]) => {
      calls.push(["checkout", ...args]);
      return { providerRef: "cs_1", kind: "redirect", url: "https://pay.test/cs_1" };
    },
    charge: async (...args: unknown[]) => {
      calls.push(["charge", ...args]);
      return answer();
    },
  } as unknown as PaymentService;
  return { calls, driver: new PaymentsSubscriptionPaymentsDriver(service) };
}

describe("PaymentsSubscriptionPaymentsDriver", () => {
  it("opens a checkout for the Market", async () => {
    const { calls, driver } = stand(async () => ({ status: PaymentStatus.Captured }));
    const page = await driver.checkout({
      reference: "sub_1:first",
      market: "sa",
      amount,
      description: "pro",
      saveMethod: true,
      returnUrl: "https://a.test/ok",
      cancelUrl: "https://a.test/no",
    });
    expect(page).toEqual({ reference: "sub_1:first", url: "https://pay.test/cs_1" });
    expect(calls[0]).toEqual([
      "checkout",
      "sa",
      {
        reference: "sub_1:first",
        amount,
        description: "pro",
        returnUrl: "https://a.test/ok",
        cancelUrl: "https://a.test/no",
        saveMethod: true,
      },
    ]);
  });

  it("charges as the merchant and maps the payment's state", async () => {
    const renewed = card;
    const cases: [
      () => Promise<{ status: PaymentStatus; method?: SavedMethod }>,
      RenewalOutcome,
    ][] = [
      [async () => ({ status: PaymentStatus.Captured, method: renewed }), RenewalOutcome.Paid],
      [async () => ({ status: PaymentStatus.Failed }), RenewalOutcome.Failed],
      [async () => ({ status: PaymentStatus.Pending }), RenewalOutcome.Pending],
      [
        async () => {
          throw PaymentUnknownError.create({ reference: "r" } as never);
        },
        RenewalOutcome.Pending,
      ],
      [
        async () => {
          throw PaymentDeclinedError.create({} as never);
        },
        RenewalOutcome.Failed,
      ],
    ];
    for (const [answer, outcome] of cases) {
      const { calls, driver } = stand(answer);
      const result = await driver.renew({
        reference: "sub_1:1:0",
        amount,
        method: card,
        description: "pro",
      });
      expect(result.outcome).toBe(outcome);
      expect(calls[0]?.[1]).toMatchObject({
        initiator: ChargeInitiator.Merchant,
        reference: "sub_1:1:0",
      });
    }
  });

  it("keeps the provider's decline code on a declined renewal, and the refusal's code without one", async () => {
    const cases: [() => Promise<never>, string][] = [
      [
        async () => {
          throw PaymentDeclinedError.create({
            provider: "stripe",
            providerCode: "insufficient_funds",
          });
        },
        "insufficient_funds",
      ],
      [
        async () => {
          throw PaymentDeclinedError.create({ provider: "stripe" });
        },
        "payment_declined",
      ],
      [
        async () => {
          throw MerchantInitiatedNotAllowedError.create({ reference: "sub_1:1:0" });
        },
        "merchant_initiated_not_allowed",
      ],
    ];
    for (const [answer, declineCode] of cases) {
      const { driver } = stand(answer);
      const result = await driver.renew({
        reference: "sub_1:1:0",
        amount,
        method: card,
        description: "pro",
      });
      expect(result).toEqual({ outcome: RenewalOutcome.Failed, declineCode });
    }
  });

  it("lets any other error through", async () => {
    const { driver } = stand(async () => {
      throw new Error("boom");
    });
    await expect(
      driver.renew({ reference: "r", amount, method: card, description: "pro" }),
    ).rejects.toThrow("boom");
  });
});
