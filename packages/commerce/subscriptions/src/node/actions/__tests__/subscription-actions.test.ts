/**
 * Stackra file contract:
 * Purpose: unit tests of the subscription actions and queries: keys, permissions and routes; a customer starts,
 *          changes, cancels, resumes and lists only their own subscriptions (another's answers not found); the sweep
 *          counts what it did; a credit pack opens a page and the balance query reads live credits.
 * Boundary: test only; the actions run over the real services, memory drivers, the fake payments and a fake context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0136 (decision 5); STA-3541.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { ApiArea, HttpMethod } from "@stackra/contracts";
import { Money } from "@stackra/money";
import type { SettingsReader } from "@stackra/settings";
import { describe, expect, it } from "@stackra/testing";

import { BillingInterval } from "#contracts/enums/billing-interval.enum";
import { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";
import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import { MemoryCreditBalancesDriver } from "#core/drivers/memory-credit-balances.driver";
import { MemorySubscriptionPlansDriver } from "#core/drivers/memory-subscription-plans.driver";
import { MemorySubscriptionsDriver } from "#core/drivers/memory-subscriptions.driver";
import { SubscriptionNotFoundError } from "#core/errors/subscription-not-found.error";
import { CreditService } from "#core/services/credit.service";
import { SubscriptionService } from "#core/services/subscription.service";
import { SubscriptionsSettings } from "#core/subscriptions.settings";
import { SubscriptionPermissions } from "#node/access/subscription.permissions";
import { CancelSubscriptionAction } from "#node/actions/cancel-subscription.action";
import { ChangeSubscriptionPlanAction } from "#node/actions/change-subscription-plan.action";
import { PayDueSubscriptionAction } from "#node/actions/pay-due-subscription.action";
import { PurchaseCreditPackAction } from "#node/actions/purchase-credit-pack.action";
import { RenewSubscriptionsAction } from "#node/actions/renew-subscriptions.action";
import { ResumeSubscriptionAction } from "#node/actions/resume-subscription.action";
import { StartSubscriptionAction } from "#node/actions/start-subscription.action";
import { CreditBalanceQuery } from "#node/queries/credit-balance.query";
import { SubscriptionsQuery } from "#node/queries/subscriptions.query";
import { CancelSubscriptionInput } from "#node/schemas/cancel-subscription-input.schema";
import { ChangeSubscriptionPlanInput } from "#node/schemas/change-subscription-plan-input.schema";
import { CreditBalanceInput } from "#node/schemas/credit-balance-input.schema";
import { PayDueSubscriptionInput } from "#node/schemas/pay-due-subscription-input.schema";
import { PurchaseCreditPackInput } from "#node/schemas/purchase-credit-pack-input.schema";
import { RenewSubscriptionsInput } from "#node/schemas/renew-subscriptions-input.schema";
import { StartSubscriptionInput } from "#node/schemas/start-subscription-input.schema";
import { SubscriptionIdInput } from "#node/schemas/subscription-id-input.schema";
import { SubscriptionsInput } from "#node/schemas/subscriptions-input.schema";
import { FakeSubscriptionPayments } from "#testing/fake-subscription-payments.fake";

const settings = { get: async () => new SubscriptionsSettings() } as unknown as SettingsReader;
const pages = { returnUrl: "https://app.test/ok", cancelUrl: "https://app.test/no" };
const base = {
  planCode: "pro",
  amount: Money.ofMinor(9900, "SAR"),
  interval: BillingInterval.Month,
  intervalCount: 1,
  trialDays: 0,
};

/** The services over fresh fakes. */
function harness() {
  const plans = new MemorySubscriptionPlansDriver();
  plans.offer(
    [
      { ...base, id: "pro_monthly" },
      { ...base, id: "pro_yearly", interval: BillingInterval.Year },
    ],
    [{ code: "credits_100", credits: 100, price: Money.ofMinor(1900, "SAR"), expiresInDays: 0 }],
  );
  const payments = new FakeSubscriptionPayments();
  const subscriptions = new SubscriptionService(new MemorySubscriptionsDriver(), plans, payments);
  const credits = new CreditService(plans, new MemoryCreditBalancesDriver(), payments);
  return { payments, subscriptions, credits };
}

describe("subscription actions", () => {
  it("are on their routes; the sweep is platform-only", () => {
    expect(kindOf(StartSubscriptionAction)?.options).toMatchObject({
      key: "subscription.start",
      permission: SubscriptionPermissions.manage,
      endpoint: { method: HttpMethod.Post, path: "/app/subscriptions" },
    });
    expect(kindOf(RenewSubscriptionsAction)?.options).toMatchObject({
      key: "subscription.renew",
      area: ApiArea.Platform,
      permission: SubscriptionPermissions.renew,
    });
  });

  it("lets a customer run their own subscription through the portal", async () => {
    const { subscriptions, payments } = harness();
    const ctx = fakeActionContext();
    const started = await new StartSubscriptionAction(subscriptions).handle(
      StartSubscriptionInput.create({ market: "sa", priceId: "pro_monthly", ...pages }),
      ctx,
    );
    expect(started).toMatchObject({ status: SubscriptionStatus.Incomplete });
    expect(started.paymentUrl).toContain(started.subscriptionId);
    const card = {
      provider: "stripe",
      connectionId: "con_1",
      token: "pm_1",
      merchantInitiated: true,
    };
    await subscriptions.paymentSucceeded(started.subscriptionId, card, ctx.now());
    const id = { subscriptionId: started.subscriptionId };
    const changed = await new ChangeSubscriptionPlanAction(subscriptions, settings).handle(
      ChangeSubscriptionPlanInput.create({ ...id, priceId: "pro_yearly" }),
      ctx,
    );
    expect(changed).toMatchObject({ pendingPriceId: "pro_yearly", entitled: true });
    const canceled = await new CancelSubscriptionAction(subscriptions, settings).handle(
      CancelSubscriptionInput.create({ ...id, atPeriodEnd: true }),
      ctx,
    );
    expect(canceled.cancelAtPeriodEnd).toBe(true);
    const resumed = await new ResumeSubscriptionAction(subscriptions, settings).handle(
      SubscriptionIdInput.create(id),
      ctx,
    );
    expect(resumed.cancelAtPeriodEnd).toBe(false);
    const list = await new SubscriptionsQuery(subscriptions, settings).handle(
      SubscriptionsInput.create({}),
      ctx,
    );
    expect(list.subscriptions.map((each) => each.id)).toEqual([started.subscriptionId]);
    expect(JSON.stringify(list)).not.toContain("pm_1");
    payments.next(RenewalOutcome.Failed);
    const sweep = await new RenewSubscriptionsAction(subscriptions, settings).handle(
      RenewSubscriptionsInput.create({ limit: 10 }),
      fakeActionContext({ now: () => new Date(Date.now() + 40 * 86_400_000) }),
    );
    expect({ ...sweep }).toEqual({ renewed: 0, pastDue: 1, canceled: 0, pending: 0 });
    const page = await new PayDueSubscriptionAction(subscriptions).handle(
      PayDueSubscriptionInput.create({ ...id, ...pages }),
      ctx,
    );
    expect(page.url).toContain(started.subscriptionId);
  });

  it("answers another customer's subscription as not found", async () => {
    const { subscriptions } = harness();
    const owner = fakeActionContext();
    const { subscriptionId } = await new StartSubscriptionAction(subscriptions).handle(
      StartSubscriptionInput.create({ market: "sa", priceId: "pro_monthly", ...pages }),
      owner,
    );
    const stranger = fakeActionContext({ actor: { ...owner.actor, id: "usr_stranger" } });
    await expect(
      new CancelSubscriptionAction(subscriptions, settings).handle(
        CancelSubscriptionInput.create({ subscriptionId, atPeriodEnd: false }),
        stranger,
      ),
    ).rejects.toThrow(SubscriptionNotFoundError);
  });

  it("buys a credit pack and reads the balance", async () => {
    const { credits } = harness();
    const ctx = fakeActionContext();
    const page = await new PurchaseCreditPackAction(credits).handle(
      PurchaseCreditPackInput.create({ market: "sa", packCode: "credits_100", ...pages }),
      ctx,
    );
    await credits.grant(ctx.actor.id, "credits_100", page.reference, ctx.now());
    const balance = await new CreditBalanceQuery(credits).handle(
      CreditBalanceInput.create({}),
      ctx,
    );
    expect(balance.credits).toBe(100);
  });
});
