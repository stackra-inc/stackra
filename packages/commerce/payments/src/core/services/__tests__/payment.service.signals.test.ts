/**
 * Stackra file contract:
 * Purpose: unit tests of `PaymentService`'s signals (STA-3964): a payment that moves to `unknown` (its provider's
 *          answer was lost) writes one warn log line with the reference, provider, connection and operation and adds
 *          one to the `payment.unknown` counter labelled by provider only; a manual `resolve` writes one audit entry
 *          with the reference, the state it left and was given, the reason and who; with no container, or one that binds
 *          no `Logger`, `Metrics` or `AuditTrail` (the ports are read lazily from the optional `Container`, never
 *          injected, so a host that binds none still boots), the same paths run and nothing throws but the refusal
 *          itself. Every stored status change is counted on `payment.status_changed` (labelled by provider and both
 *          states) and audited with the reference and both states (STA-3958); a trail that refuses it fails a normal
 *          change, while the lost-answer path still answers `PaymentUnknownError`.
 * Boundary: test only; the service runs over the gateway fake, the gateways fake, the memory records, a fixed clock,
 *           a container stand-in and recording doubles of the three optional ports.
 * Runtime: node (vitest)
 * Governing contract: ADR 0357 (decision 6: the unknown state); ADR 0212 (decision 1: the manual resolution is
 *                     audited); ADR 0184 (telemetry); STA-3964; ADR 0212 (as amended 9 Dec 2026 by STA-3958).
 */
import type { AuditEntry } from "@stackra/actions/contracts";
import type { AnyClass, Container } from "@stackra/container";
import { AuditTrail } from "@stackra/actions/contracts";
import { ActorKind, Clock, Logger, Metrics, Realm } from "@stackra/contracts";
import type { Actor, TraceAttributes } from "@stackra/contracts";
import { refusal } from "@stackra/errors/testing";
import { Money } from "@stackra/money";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { ChargeInitiator } from "#contracts/enums/charge-initiator.enum";
import { PaymentStatus } from "#contracts/enums/payment-status.enum";
import { PAYMENT_RESOLVE_AUDIT_KEY } from "#core/constants/payment-resolve-audit-key.constant";
import { PAYMENT_STATUS_CHANGED } from "#core/constants/payment-status-changed-audit-event.constant";
import { PAYMENT_UNKNOWN_EVENT } from "#core/constants/payment-unknown-event.constant";
import { PAYMENT_UNKNOWN_METRIC } from "#core/constants/payment-unknown-metric.constant";
import { MemoryPaymentRecordsDriver } from "#core/drivers/memory-payment-records.driver";
import { PaymentUnknownError } from "#core/errors/payment-unknown.error";
import { PaymentService } from "#core/services/payment.service";
import { ConnectedAccountLimitsFake } from "#testing/connected-account-limits.fake";
import { PaymentGatewayFake } from "#testing/payment-gateway.fake";
import { PaymentGatewaysFake } from "#testing/payment-gateways.fake";

/** A clock that reads a set instant. */
class FixedClock extends Clock {
  /** The instant every read returns. */
  at = new Date("2026-12-09T10:00:00Z");

  /** The set instant. */
  now(): Date {
    return new Date(this.at);
  }
}

/** A logger that keeps every line it is given. */
class RecordingLogger extends Logger {
  /** Every line, in order, with its level. */
  readonly lines: {
    level: string;
    event: string;
    fields?: Readonly<Record<string, unknown>> | undefined;
  }[] = [];

  /** Keeps a debug line. */
  debug(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "debug", event, fields });
  }

  /** Keeps an info line. */
  info(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "info", event, fields });
  }

  /** Keeps a warn line. */
  warn(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "warn", event, fields });
  }

  /** Keeps an error line. */
  error(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "error", event, fields });
  }
}

/** Metrics that keep every counter increment. */
class RecordingMetrics extends Metrics {
  /** Every counter increment, in order. */
  readonly counters: {
    name: string;
    delta: number;
    attributes?: TraceAttributes | undefined;
  }[] = [];

  /** Keeps the increment. */
  counter(name: string, delta: number, attributes?: TraceAttributes): void {
    this.counters.push({ name, delta, attributes });
  }

  /** Not used by the service. */
  histogram(): void {
    return undefined;
  }

  /** Not used by the service. */
  gauge(): void {
    return undefined;
  }
}

/** An audit trail that keeps every entry. */
class RecordingAuditTrail extends AuditTrail {
  /** Every entry, in order. */
  readonly entries: AuditEntry[] = [];

  /** Keeps the entry. */
  record(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
    return Promise.resolve();
  }
}

const amount = Money.ofMinor(10_000, "SAR");
const request = {
  reference: "ord_1",
  amount,
  description: "Order 1",
  returnUrl: "https://shop.example/ok",
  cancelUrl: "https://shop.example/no",
};
const method = {
  provider: "fake",
  connectionId: "conn_fake",
  token: "tok_1",
  merchantInitiated: false,
};
const manager: Actor = { kind: ActorKind.User, id: "usr_1", realm: Realm.Staff };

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

describe("PaymentService signals", () => {
  let gateway: PaymentGatewayFake;
  let records: MemoryPaymentRecordsDriver;
  let logger: RecordingLogger;
  let metrics: RecordingMetrics;
  let audit: RecordingAuditTrail;
  let payments: PaymentService;

  beforeEach(() => {
    gateway = PaymentGatewayFake.with();
    records = new MemoryPaymentRecordsDriver();
    logger = new RecordingLogger();
    metrics = new RecordingMetrics();
    audit = new RecordingAuditTrail();
    payments = new PaymentService(
      PaymentGatewaysFake.with([gateway]),
      records,
      new FixedClock(),
      ConnectedAccountLimitsFake.with(),
      undefined,
      containerOf(
        new Map<AnyClass, object>([
          [Logger, logger],
          [Metrics, metrics],
          [AuditTrail, audit],
        ]),
      ),
    );
  });

  it("logs a warning and counts by provider when a checkout's answer is lost", async () => {
    gateway.loseNext();
    await expect(payments.checkout("m1", request)).rejects.toRefuseWith(
      refusal(PaymentUnknownError, { reference: "ord_1" }),
    );
    expect(logger.lines).toEqual([
      {
        level: "warn",
        event: PAYMENT_UNKNOWN_EVENT,
        fields: {
          reference: "ord_1",
          provider: "fake",
          connectionId: (await records.find("ord_1"))?.connectionId,
          operation: "checkout",
        },
      },
    ]);
    expect(metrics.counters.filter((counter) => counter.name === PAYMENT_UNKNOWN_METRIC)).toEqual([
      { name: PAYMENT_UNKNOWN_METRIC, delta: 1, attributes: { provider: "fake" } },
    ]);
  });

  it("names the operation and keeps the token out of the log on a lost charge", async () => {
    gateway.loseNext();
    await expect(
      payments.charge({ reference: "inv_1", amount, method, initiator: ChargeInitiator.Customer }),
    ).rejects.toRefuseWith(refusal(PaymentUnknownError, { reference: "inv_1" }));
    expect(logger.lines).toHaveLength(1);
    expect(logger.lines[0]?.fields).toMatchObject({ reference: "inv_1", operation: "charge" });
    expect(JSON.stringify(logger.lines)).not.toContain("tok_1");
    const unknown = metrics.counters.find((counter) => counter.name === PAYMENT_UNKNOWN_METRIC);
    expect(Object.keys(unknown?.attributes ?? {})).toEqual(["provider"]);
  });

  it("signals nothing when a call succeeds", async () => {
    await payments.checkout("m1", request);
    expect(logger.lines).toEqual([]);
    expect(metrics.counters).toEqual([]);
  });

  it("writes one audit entry for a manual resolution", async () => {
    gateway.loseNext();
    await expect(payments.checkout("m1", request)).rejects.toRefuseWith(
      refusal(PaymentUnknownError),
    );
    await payments.resolve("ord_1", PaymentStatus.Captured, {
      by: "usr_1",
      reason: " Receipt printed ",
      actor: manager,
    });
    const resolutions = audit.entries.filter(
      (entry) => entry.call.key === PAYMENT_RESOLVE_AUDIT_KEY,
    );
    expect(resolutions).toHaveLength(1);
    expect(resolutions[0]).toMatchObject({
      call: { key: PAYMENT_RESOLVE_AUDIT_KEY, kind: "action", actor: manager },
      at: new Date("2026-12-09T10:00:00Z"),
      outcome: "ok",
      fields: {
        reference: "ord_1",
        provider: "fake",
        from: PaymentStatus.Unknown,
        to: PaymentStatus.Captured,
        reason: "Receipt printed",
        by: "usr_1",
      },
    });
  });

  it("audits a resolution without a typed actor as the platform, naming who in the fields", async () => {
    gateway.loseNext();
    await expect(payments.checkout("m1", request)).rejects.toRefuseWith(
      refusal(PaymentUnknownError),
    );
    await payments.resolve("ord_1", PaymentStatus.Failed, { by: "usr_2", reason: "Declined" });
    const resolutions = audit.entries.filter(
      (entry) => entry.call.key === PAYMENT_RESOLVE_AUDIT_KEY,
    );
    expect(resolutions).toHaveLength(1);
    expect(resolutions[0]?.call.actor.kind).toBe(ActorKind.System);
    expect(resolutions[0]?.fields).toMatchObject({ by: "usr_2", to: PaymentStatus.Failed });
  });

  it("writes no audit entry for a refused resolution", async () => {
    await payments.checkout("m1", request);
    await expect(
      payments.resolve("ord_1", PaymentStatus.Captured, { by: "usr_1", reason: "x" }),
    ).rejects.toThrow();
    expect(audit.entries.filter((entry) => entry.call.key === PAYMENT_RESOLVE_AUDIT_KEY)).toEqual(
      [],
    );
  });

  it.each(["none", "absent"] as const)(
    "runs the same paths with %s of the Logger, Metrics and AuditTrail bound",
    async (binding) => {
      const plain = new PaymentService(
        PaymentGatewaysFake.with([gateway]),
        records,
        new FixedClock(),
        ConnectedAccountLimitsFake.with(),
        undefined,
        binding === "absent" ? undefined : containerOf(new Map()),
      );
      gateway.loseNext();
      await expect(plain.checkout("m1", request)).rejects.toRefuseWith(
        refusal(PaymentUnknownError, { reference: "ord_1" }),
      );
      const record = await plain.resolve("ord_1", PaymentStatus.Captured, {
        by: "usr_1",
        reason: "Receipt printed",
      });
      expect(record.status).toBe(PaymentStatus.Captured);
      expect(logger.lines).toEqual([]);
    },
  );

  it("counts and audits every stored status change with both states (STA-3958)", async () => {
    gateway.loseNext();
    await expect(payments.checkout("m1", request)).rejects.toRefuseWith(
      refusal(PaymentUnknownError),
    );
    await payments.resolve("ord_1", PaymentStatus.Captured, { by: "usr_1", reason: "Paid" });
    const changes = audit.entries.filter((entry) => entry.call.key === PAYMENT_STATUS_CHANGED.key);
    expect(changes.map((entry) => [entry.fields.from, entry.fields.to])).toEqual([
      [PaymentStatus.Pending, PaymentStatus.Unknown],
      [PaymentStatus.Unknown, PaymentStatus.Captured],
    ]);
    expect(changes[0]?.fields).toMatchObject({
      reference: "ord_1",
      provider: "fake",
      amountMinor: 10_000,
      currency: "SAR",
    });
    expect(
      metrics.counters
        .filter((counter) => counter.name === PAYMENT_STATUS_CHANGED.name)
        .map((counter) => counter.attributes),
    ).toEqual([
      { provider: "fake", from: PaymentStatus.Pending, to: PaymentStatus.Unknown },
      { provider: "fake", from: PaymentStatus.Unknown, to: PaymentStatus.Captured },
    ]);
  });

  it("fails a normal change whose evidence is refused, and keeps the provider's error on a lost answer", async () => {
    const refusing = new (class extends AuditTrail {
      record(): Promise<void> {
        return Promise.reject(new Error("trail down"));
      }
    })();
    const strict = new PaymentService(
      PaymentGatewaysFake.with([gateway]),
      records,
      new FixedClock(),
      ConnectedAccountLimitsFake.with(),
      undefined,
      containerOf(new Map<AnyClass, object>([[AuditTrail, refusing]])),
    );
    gateway.loseNext();
    await expect(strict.checkout("m1", request)).rejects.toRefuseWith(
      refusal(PaymentUnknownError, { reference: "ord_1" }),
    );
    await expect(
      strict.resolve("ord_1", PaymentStatus.Captured, { by: "usr_1", reason: "Paid" }),
    ).rejects.toThrow("trail down");
  });
});
