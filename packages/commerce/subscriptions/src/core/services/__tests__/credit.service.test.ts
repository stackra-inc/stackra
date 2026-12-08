/**
 * Stackra file contract:
 * Purpose: unit tests of `CreditService`: buying a pack opens a hosted page whose reference names the pack and the
 *          buyer, a confirmed reference grants once with the pack's expiry (and a reference `purchase` did not write is
 *          refused), spending is once per key from the grant that expires first, all or nothing, a non-positive spend
 *          is refused, and the balance counts live credits only.
 * Boundary: test only; the memory drivers and `FakeSubscriptionPayments` stand in for storage and payments.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3541 (credit packs).
 */
import { Money } from "@stackra/money";
import { describe, expect, it } from "@stackra/testing";

import { MemoryCreditBalancesDriver } from "#core/drivers/memory-credit-balances.driver";
import { MemorySubscriptionPlansDriver } from "#core/drivers/memory-subscription-plans.driver";
import { CreditPackNotFoundError } from "#core/errors/credit-pack-not-found.error";
import { InsufficientCreditsError } from "#core/errors/insufficient-credits.error";
import { CreditService } from "#core/services/credit.service";
import { FakeSubscriptionPayments } from "#testing/fake-subscription-payments.fake";

const DAY = 86_400_000;
const t0 = new Date("2026-03-01T00:00:00Z");

/** The service with a 100-credit pack lasting 30 days and a 50-credit pack that never expires. */
function harness() {
  const plans = new MemorySubscriptionPlansDriver();
  plans.offer(
    [],
    [
      { code: "credits_100", credits: 100, price: Money.ofMinor(1900, "SAR"), expiresInDays: 30 },
      { code: "credits_50", credits: 50, price: Money.ofMinor(1000, "SAR"), expiresInDays: 0 },
    ],
  );
  const payments = new FakeSubscriptionPayments();
  const credits = new CreditService(plans, new MemoryCreditBalancesDriver(), payments);
  return { plans, payments, credits };
}

describe("CreditService", () => {
  it("opens a hosted page for a pack that does not save the method", async () => {
    const { credits, payments, plans } = harness();
    const page = await credits.purchase({
      customerId: "usr_1",
      market: "sa",
      packCode: "credits_100",
      returnUrl: "https://app.test/ok",
      cancelUrl: "https://app.test/no",
    });
    expect(page.reference).toMatch(/^crp_/u);
    expect(payments.checkouts[0]).toMatchObject({
      saveMethod: false,
      amount: Money.ofMinor(1900, "SAR"),
    });
    await expect(
      credits.purchase({
        customerId: "usr_1",
        market: "sa",
        packCode: "nope",
        returnUrl: "https://a.test",
        cancelUrl: "https://a.test",
      }),
    ).rejects.toThrow(CreditPackNotFoundError);
    expect(await plans.creditPacks()).toHaveLength(2);
    expect(await plans.prices()).toEqual([]);
  });

  it("grants a purchase to the buyer and the pack its reference names, once", async () => {
    const { credits } = harness();
    const page = await credits.purchase({
      customerId: "usr:1",
      market: "sa",
      packCode: "credits_50",
      returnUrl: "https://app.test/ok",
      cancelUrl: "https://app.test/no",
    });
    expect(page.reference).toMatch(/^crp_[0-9a-f]{32}:credits_50:usr%3A1$/u);
    expect(await credits.grantPurchase(page.reference, t0)).toBe(true);
    expect(await credits.grantPurchase(page.reference, t0)).toBe(false);
    expect(await credits.balance("usr:1", t0)).toBe(50);
    expect(await credits.balance("usr_1", t0)).toBe(0);
    for (const bad of ["ord_1", "crp_x", "crp_x:credits_50", "crp_x::usr_1", "crp_x:%E0:usr_1"])
      await expect(credits.grantPurchase(bad, t0)).rejects.toThrow(TypeError);
    await expect(credits.grantPurchase("crp_x:gone:usr_1", t0)).rejects.toThrow(
      CreditPackNotFoundError,
    );
  });

  it("refuses to spend a zero, fractional or negative amount", async () => {
    const { credits } = harness();
    await credits.grant("usr_1", "credits_50", "ref_1", t0);
    for (const amount of [0, -100, 1.5, Number.NaN])
      await expect(credits.spend("usr_1", amount, `job_${amount}`, t0)).rejects.toThrow(RangeError);
    expect(await credits.balance("usr_1", t0)).toBe(50);
  });

  it("grants a confirmed reference once, with the pack's expiry", async () => {
    const { credits } = harness();
    expect(await credits.grant("usr_1", "credits_100", "ref_1", t0)).toBe(true);
    expect(await credits.grant("usr_1", "credits_100", "ref_1", t0)).toBe(false);
    expect(await credits.balance("usr_1", t0)).toBe(100);
    expect(await credits.balance("usr_1", new Date(t0.getTime() + 30 * DAY))).toBe(0);
  });

  it("spends once per key from the grant that expires first, all or nothing", async () => {
    const { credits } = harness();
    await credits.grant("usr_1", "credits_50", "ref_never", t0);
    await credits.grant("usr_1", "credits_100", "ref_30d", t0);
    expect(await credits.spend("usr_1", 120, "job_1", t0)).toBe(30);
    expect(await credits.spend("usr_1", 120, "job_1", t0)).toBe(30);
    expect(await credits.balance("usr_1", t0)).toBe(30);
    expect(await credits.balance("usr_1", new Date(t0.getTime() + 31 * DAY))).toBe(30);
    await expect(credits.spend("usr_1", 31, "job_2", t0)).rejects.toMatchObject({
      available: 30,
      requested: 31,
    });
    await expect(credits.spend("usr_1", 31, "job_2", t0)).rejects.toThrow(InsufficientCreditsError);
    expect(await credits.balance("usr_1", t0)).toBe(30);
  });
});
