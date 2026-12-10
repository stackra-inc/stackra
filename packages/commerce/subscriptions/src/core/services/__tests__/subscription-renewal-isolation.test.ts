/**
 * Stackra file contract:
 * Purpose: unit tests of `SubscriptionService#renewDue`'s isolation (STA-3961): a renewal that throws is logged with
 *          its subscription's id, counted and reported, left as it was, and the rest of the batch still renews; one
 *          summary line is logged per sweep; a declined renewal keeps the provider's decline code on the subscription
 *          until a later renewal is paid; and the service still runs with no container, or a container that binds no
 *          logger, metrics or reporter (the ports are read lazily from the optional `Container`, never injected, so a
 *          host that binds none still boots).
 * Boundary: test only; the memory drivers stand in for storage, and in-test stand-ins for the payments package, the
 *           container, the logger, the metrics and the error reporter.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3961; STA-3541.
 */
import type { AnyClass, Container } from "@stackra/container";
import { Logger, Metrics, type TraceAttributes } from "@stackra/contracts";
import { ErrorReporter } from "@stackra/errors/contracts";
import { Money } from "@stackra/money";
import type { SavedMethod } from "@stackra/payments/contracts";
import { describe, expect, it } from "@stackra/testing";

import { BillingInterval } from "#contracts/enums/billing-interval.enum";
import { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";
import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import { SubscriptionPayments } from "#contracts/ports/subscription-payments.port";
import type { HostedPaymentRequest } from "#contracts/types/hosted-payment-request.type";
import type { HostedPayment } from "#contracts/types/hosted-payment.type";
import type { RenewalAnswer } from "#contracts/types/renewal-answer.type";
import type { RenewalCharge } from "#contracts/types/renewal-charge.type";
import type { Subscription } from "#contracts/types/subscription.type";
import type { SubscriptionPrice } from "#contracts/types/subscription-price.type";
import { MemorySubscriptionPlansDriver } from "#core/drivers/memory-subscription-plans.driver";
import { MemorySubscriptionsDriver } from "#core/drivers/memory-subscriptions.driver";
import { SubscriptionService } from "#core/services/subscription.service";
import type { SubscriptionRules } from "#core/types/subscription-rules.type";

const t0 = new Date("2026-01-15T10:00:00Z");
const rules: SubscriptionRules = { retryDays: [1, 3], graceDays: 7 };
const card: SavedMethod = {
  provider: "stripe",
  connectionId: "con_1",
  token: "pm_1",
  merchantInitiated: true,
};
const monthly: SubscriptionPrice = {
  id: "pro_monthly",
  planCode: "pro",
  amount: Money.ofMinor(9900, "SAR"),
  interval: BillingInterval.Month,
  intervalCount: 1,
  trialDays: 0,
};

/** Payments that throw for the subscription ids in `throwing` and answer the rest from `answer`. */
class ScriptedPayments extends SubscriptionPayments {
  /** The references charged, in order. */
  readonly charged: string[] = [];

  /** The answer of every other renewal. */
  answer: RenewalAnswer;

  /** The subscription ids whose renewal throws. */
  private readonly throwing: ReadonlySet<string>;

  /**
   * @param throwing - the subscription ids whose renewal throws.
   * @param answer - the answer of every other renewal.
   */
  constructor(
    throwing: ReadonlySet<string>,
    answer: RenewalAnswer = { outcome: RenewalOutcome.Paid },
  ) {
    super();
    this.throwing = throwing;
    this.answer = answer;
  }

  /** Not used here. */
  async checkout(request: HostedPaymentRequest): Promise<HostedPayment> {
    return { reference: request.reference, url: "https://pay.example.test/" };
  }

  /** Throws for a scripted id, else answers. */
  async renew(charge: RenewalCharge): Promise<RenewalAnswer> {
    this.charged.push(charge.reference);
    if (this.throwing.has(charge.reference.split(":")[0] ?? "")) throw new Error("provider down");
    return this.answer;
  }
}

/** A logger that keeps its lines. */
class KeptLogger extends Logger {
  /** The lines, in order. */
  readonly lines: { level: string; event: string; fields?: Readonly<Record<string, unknown>> }[] =
    [];

  /** Keeps a debug line. */
  debug(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "debug", event, ...(fields === undefined ? {} : { fields }) });
  }

  /** Keeps an info line. */
  info(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "info", event, ...(fields === undefined ? {} : { fields }) });
  }

  /** Keeps a warning. */
  warn(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "warn", event, ...(fields === undefined ? {} : { fields }) });
  }

  /** Keeps an error line. */
  error(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "error", event, ...(fields === undefined ? {} : { fields }) });
  }
}

/** Metrics that keep their counter calls. */
class KeptMetrics extends Metrics {
  /** The counter calls, in order. */
  readonly counters: { name: string; delta: number; attributes?: TraceAttributes }[] = [];

  /** Keeps a counter call. */
  counter(name: string, delta: number, attributes?: TraceAttributes): void {
    this.counters.push({ name, delta, ...(attributes === undefined ? {} : { attributes }) });
  }

  /** Not used here. */
  histogram(): void {}

  /** Not used here. */
  gauge(): void {}
}

/** A reporter that keeps what it was given. */
class KeptReporter extends ErrorReporter {
  /** The errors reported, in order. */
  readonly reported: unknown[] = [];

  /** Keeps a report. */
  report(error: unknown): void {
    this.reported.push(error);
  }
}

/** An active subscription with id `id` whose period ends `offset` milliseconds after `t0`. */
function activeSubscription(id: string, offset: number): Subscription {
  return {
    id,
    customerId: `usr_${id}`,
    market: "sa",
    priceId: monthly.id,
    status: SubscriptionStatus.Active,
    currentPeriodStart: new Date(t0.getTime() - 30 * 86_400_000),
    currentPeriodEnd: new Date(t0.getTime() + offset),
    cancelAtPeriodEnd: false,
    method: card,
    failedAttempts: 0,
    createdAt: new Date(t0.getTime() - 30 * 86_400_000),
  };
}

/** A container that binds `bound` (by port) and nothing else. */
function containerOf(bound: Map<AnyClass, object>): Container {
  return {
    has: (port: AnyClass) => bound.has(port),
    get: (port: AnyClass) => {
      const value = bound.get(port);
      if (value === undefined) throw new Error("unbound");
      return value;
    },
  } as unknown as Container;
}

/** Three active subscriptions due in order (`sub_a`, `sub_b`, `sub_c`), over `payments`. */
async function harness(payments: ScriptedPayments, binding: "all" | "none" | "absent" = "all") {
  const plans = new MemorySubscriptionPlansDriver();
  plans.offer([monthly]);
  const store = new MemorySubscriptionsDriver();
  for (const [index, id] of ["sub_a", "sub_b", "sub_c"].entries())
    await store.save(activeSubscription(id, index * 1000));
  const logger = new KeptLogger();
  const metrics = new KeptMetrics();
  const reporter = new KeptReporter();
  const bound = new Map<AnyClass, object>(
    binding === "all"
      ? [
          [Logger, logger],
          [Metrics, metrics],
          [ErrorReporter, reporter],
        ]
      : [],
  );
  const service = new SubscriptionService(
    store,
    plans,
    payments,
    binding === "absent" ? undefined : containerOf(bound),
  );
  return { store, logger, metrics, reporter, service };
}

describe("SubscriptionService#renewDue isolation", () => {
  it("renews the first and third when the second throws, and records the failure", async () => {
    const payments = new ScriptedPayments(new Set(["sub_b"]));
    const { store, logger, metrics, reporter, service } = await harness(payments);
    const now = new Date(t0.getTime() + 5000);

    const after = await service.renewDue(rules, now);

    expect(payments.charged.map((reference) => reference.split(":")[0])).toEqual([
      "sub_a",
      "sub_b",
      "sub_c",
    ]);
    expect(after.map((subscription) => subscription.id)).toEqual(["sub_a", "sub_c"]);
    for (const subscription of after)
      expect(subscription.currentPeriodStart.getTime()).toBeLessThan(
        subscription.currentPeriodEnd.getTime() - 86_400_000,
      );
    // The one that threw is left as it was, so the next sweep tries it again under the same reference.
    expect(await store.find("sub_b")).toEqual(activeSubscription("sub_b", 1000));

    expect(logger.lines).toContainEqual({
      level: "warn",
      event: "subscriptions.renewal_threw",
      fields: { subscriptionId: "sub_b", status: SubscriptionStatus.Active, error: "unexpected" },
    });
    expect(metrics.counters).toEqual([
      { name: "subscriptions.renewal.failed", delta: 1, attributes: { error: "unexpected" } },
    ]);
    expect(reporter.reported).toHaveLength(1);
    expect((reporter.reported[0] as Error).message).toBe("provider down");
    expect(logger.lines.filter((line) => line.event === "subscriptions.renewal_sweep")).toEqual([
      {
        level: "info",
        event: "subscriptions.renewal_sweep",
        fields: { due: 3, renewed: 2, pastDue: 0, canceled: 0, skipped: 0, failed: 1 },
      },
    ]);
  });

  it.each(["none", "absent"] as const)(
    "keeps going with %s of the logger, metrics and reporter bound",
    async (binding) => {
      const payments = new ScriptedPayments(new Set(["sub_a", "sub_b"]));
      const { service, logger, metrics, reporter } = await harness(payments, binding);
      const after = await service.renewDue(rules, new Date(t0.getTime() + 5000));
      expect(after.map((subscription) => subscription.id)).toEqual(["sub_c"]);
      expect(logger.lines).toHaveLength(0);
      expect(metrics.counters).toHaveLength(0);
      expect(reporter.reported).toHaveLength(0);
    },
  );

  it("keeps the decline code on a declined renewal and clears it when a later one is paid", async () => {
    const payments = new ScriptedPayments(new Set(), {
      outcome: RenewalOutcome.Failed,
      declineCode: "insufficient_funds",
    });
    const { store, logger, service } = await harness(payments);
    const now = new Date(t0.getTime() + 5000);

    const declined = await service.renewDue(rules, now);
    expect(declined.map((subscription) => subscription.declineCode)).toEqual([
      "insufficient_funds",
      "insufficient_funds",
      "insufficient_funds",
    ]);
    expect((await store.find("sub_a"))?.status).toBe(SubscriptionStatus.PastDue);
    expect(logger.lines.at(-1)?.fields).toMatchObject({ pastDue: 3, failed: 0 });

    payments.answer = { outcome: RenewalOutcome.Paid };
    const [paid] = await service.renewDue(rules, new Date(now.getTime() + 2 * 86_400_000));
    expect(paid?.status).toBe(SubscriptionStatus.Active);
    expect(paid).not.toHaveProperty("declineCode");
  });
});
