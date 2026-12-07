/**
 * Stackra file contract:
 * Purpose: proves `ServiceMeterTotalsDriver` reads the usage service's totals and fails closed: it returns the answer's
 *          total, caches it for `maxAgeSeconds` per scope, meter and window, drops lapsed answers when it caches a
 *          new one, asks again on every check when the max age is 0, and throws (caching nothing) for a failed call, an answer for another scope, meter or window, a
 *          total that is not a number, and a platform-wide read.
 * Boundary: unit tier; a scripted `MeterServiceChannel` and a settable clock, no network.
 * Runtime: node
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07); ADR 0260 (decision 6); STA-3542.
 */
import { Driver } from "@stackra/container";
import { Clock, type PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { MeterServiceChannel } from "#contracts/ports/meter-service-channel.port";
import type { MeterTotalWire } from "#contracts/types/meter-total-wire.type";
import { ServiceMeterTotalsDriver } from "#core/drivers/service-meter-totals.driver";

/** The asked scope. */
const ACME = "scp_01j9z3k4m5n6p7q8r9s0t1v2w1" as PublicId;

/** Another scope, which an answer must never be trusted for. */
const OTHER = "scp_01j9z3k4m5n6p7q8r9s0t1v2w2" as PublicId;

/** The December 2026 quota window. */
const FROM = new Date("2026-12-01T00:00:00.000Z");

/** Its exclusive end. */
const TO = new Date("2027-01-01T00:00:00.000Z");

/** The usage service's answer for ACME's tokens in December. */
const WIRE: MeterTotalWire = {
  scopeId: ACME,
  meter: "ai.tokens",
  from: FROM.toISOString(),
  to: TO.toISOString(),
  total: 1200,
  maxAgeSeconds: 5,
};

/** A clock the test moves. */
class SteppedClockDriver extends Driver(Clock) {
  /** The current time. */
  at = new Date("2026-12-07T09:00:00Z");

  /** The current time. */
  now(): Date {
    return this.at;
  }
}

/** Answers each read from a script and records the reads. */
class ScriptedMeterServiceChannelDriver extends Driver(MeterServiceChannel) {
  /** Reads made, as `meter|from|to`. */
  readonly reads: string[] = [];

  /**
   * @param answer - what the next read resolves, or rejects with when it is an Error.
   */
  constructor(public answer: MeterTotalWire | Error) {
    super();
  }

  /** Records the read and answers it. */
  total(meter: string, from: Date, to: Date): Promise<MeterTotalWire> {
    this.reads.push(`${meter}|${from.toISOString()}|${to.toISOString()}`);
    return this.answer instanceof Error
      ? Promise.reject(this.answer)
      : Promise.resolve(this.answer);
  }
}

/** How many answers `driver` holds in its private cache (read, never written, by the lapse test). */
function cachedAnswers(driver: ServiceMeterTotalsDriver): number {
  return (driver as unknown as { readonly cache: ReadonlyMap<string, unknown> }).cache.size;
}

/** Guards that a quota check reads the tenant's billed usage and never lets a call through unread. */
describe(ServiceMeterTotalsDriver, () => {
  /** One call for two checks within the max age; a new call once it lapses. */
  it("returns the usage service's total and caches it for its max age", async () => {
    const clock = new SteppedClockDriver();
    const channel = new ScriptedMeterServiceChannelDriver(WIRE);
    const driver = new ServiceMeterTotalsDriver(channel, clock);

    await expect(driver.total("ai.tokens", ACME, FROM, TO)).resolves.toBe(1200);
    await expect(driver.total("ai.tokens", ACME, FROM, TO)).resolves.toBe(1200);
    expect(channel.reads).toEqual([`ai.tokens|${FROM.toISOString()}|${TO.toISOString()}`]);

    clock.at = new Date(clock.at.getTime() + 5000);
    channel.answer = { ...WIRE, total: 1300 };
    await expect(driver.total("ai.tokens", ACME, FROM, TO)).resolves.toBe(1300);
    expect(channel.reads).toHaveLength(2);
  });

  /** A long-lived process keeps only fresh answers, never one per scope it ever checked. */
  it("drops lapsed answers when it caches a new one", async () => {
    const clock = new SteppedClockDriver();
    const channel = new ScriptedMeterServiceChannelDriver(WIRE);
    const driver = new ServiceMeterTotalsDriver(channel, clock);

    await driver.total("ai.tokens", ACME, FROM, TO);
    channel.answer = { ...WIRE, scopeId: OTHER };
    await driver.total("ai.tokens", OTHER, FROM, TO);
    expect(cachedAnswers(driver)).toBe(2);

    clock.at = new Date(clock.at.getTime() + 5000);
    channel.answer = WIRE;
    await driver.total("ai.tokens", ACME, FROM, TO);
    // OTHER's answer lapsed and was dropped; ACME's was replaced by the fresh one
    expect(cachedAnswers(driver)).toBe(1);
  });

  /** A max age of 0 is the usage service asking to be read on every check. */
  it("asks again on every check when the answer may not be cached", async () => {
    const channel = new ScriptedMeterServiceChannelDriver({ ...WIRE, maxAgeSeconds: 0 });
    const driver = new ServiceMeterTotalsDriver(channel, new SteppedClockDriver());

    await driver.total("ai.tokens", ACME, FROM, TO);
    await driver.total("ai.tokens", ACME, FROM, TO);

    expect(channel.reads).toHaveLength(2);
  });

  /** The usage service down: the check throws, and the next one asks again. */
  it("throws when the usage service cannot answer, and caches nothing", async () => {
    const channel = new ScriptedMeterServiceChannelDriver(new Error("unreachable"));
    const driver = new ServiceMeterTotalsDriver(channel, new SteppedClockDriver());

    await expect(driver.total("ai.tokens", ACME, FROM, TO)).rejects.toThrow(
      /could not total ai\.tokens/,
    );
    channel.answer = WIRE;
    await expect(driver.total("ai.tokens", ACME, FROM, TO)).resolves.toBe(1200);
    expect(channel.reads).toHaveLength(2);
  });

  /** An answer for another scope, meter or window is never trusted. */
  it.each([
    ["scope", { ...WIRE, scopeId: OTHER }],
    ["platform", { ...WIRE, scopeId: null }],
    ["meter", { ...WIRE, meter: "messages.sent" }],
    ["window start", { ...WIRE, from: "2026-11-01T00:00:00.000Z" }],
    ["window end", { ...WIRE, to: "2026-12-02T00:00:00.000Z" }],
  ])("throws on an answer for another %s", async (_what, answer: MeterTotalWire) => {
    const driver = new ServiceMeterTotalsDriver(
      new ScriptedMeterServiceChannelDriver(answer),
      new SteppedClockDriver(),
    );

    await expect(driver.total("ai.tokens", ACME, FROM, TO)).rejects.toThrow(
      /another scope or window/,
    );
  });

  /** A total the reader cannot compare reads as no answer. */
  it("throws on a total that is not a finite number", async () => {
    const driver = new ServiceMeterTotalsDriver(
      new ScriptedMeterServiceChannelDriver({ ...WIRE, total: Number.NaN }),
      new SteppedClockDriver(),
    );

    await expect(driver.total("ai.tokens", ACME, FROM, TO)).rejects.toThrow(/not a number/);
  });

  /** The usage service meters scopes only; a platform quota binds the Postgres rollup instead. */
  it("refuses a platform-wide read without asking", async () => {
    const channel = new ScriptedMeterServiceChannelDriver(WIRE);
    const driver = new ServiceMeterTotalsDriver(channel, new SteppedClockDriver());

    await expect(driver.total("ai.tokens", undefined, FROM, TO)).rejects.toBeInstanceOf(RangeError);
    expect(channel.reads).toEqual([]);
  });
});
