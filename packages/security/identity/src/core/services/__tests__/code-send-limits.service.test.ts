/**
 * Stackra file contract:
 * Purpose: unit tests of `CodeSendLimitsService` over the memory `RateLimitStore` (STA-3683): each default limit
 *          (per address per ten minutes and per day, per network address, the global brake), the stricter native and
 *          unattested native tiers, the one generic refusal for every cause, a known and an unknown address answered
 *          alike, an IPv6 caller counted by its /64, the once-a-minute brake alert, a refused send that spends nothing
 *          wider (no brake tripped by one caller, no daily quota lost), the refill after the window, and the fail-open
 *          store outage.
 * Boundary: test only; a movable clock and a logger that keeps its lines.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3683.
 */
import { RateLimitStore } from "@stackra/actions/contracts";
import { MemoryRateLimitStoreDriver } from "@stackra/actions";
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import { Clock, Logger } from "@stackra/contracts";
import { isRefusal, RateLimitedError, rateLimitHeaders } from "@stackra/errors";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { CodeSendLimitsConfig } from "#config/code-send-limits.config";
import { CodeSendTier } from "#contracts/enums/code-send-tier.enum";
import { CODE_SEND_BRAKE } from "#core/constants/code-send-brake.constant";
import { CODE_SEND_LIMITED } from "#core/constants/code-send-limited.constant";
import { CODE_SEND_LIMITS_UNAVAILABLE } from "#core/constants/code-send-limits-unavailable.constant";
import { CodeSendLimitsService } from "#core/services/code-send-limits.service";

/** A clock the test moves. */
class MovableClockDriver extends Driver(Clock) {
  at = new Date("2026-12-08T09:00:00Z");

  now(): Date {
    return new Date(this.at);
  }
}

/** A logger that keeps every line. */
class LinesLoggerDriver extends Driver(Logger) {
  readonly lines: { level: string; event: string; fields: Record<string, unknown> }[] = [];

  debug(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "debug", event, fields });
  }

  info(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "info", event, fields });
  }

  warn(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "warn", event, fields });
  }

  error(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "error", event, fields });
  }
}

/** A store that always fails, as an unreachable Valkey does. */
class BrokenStoreDriver extends Driver(RateLimitStore) {
  async take(): Promise<never> {
    throw new Error("valkey unreachable");
  }
}

/** The refusal `send` throws, or `undefined` when it passed. */
async function refusalOf(send: Promise<void>): Promise<unknown> {
  try {
    await send;
    return undefined;
  } catch (error) {
    return error;
  }
}

const WEB = CodeSendTier.Web;

describe("CodeSendLimitsService", () => {
  let clock: MovableClockDriver;
  let logger: LinesLoggerDriver;
  let limits: CodeSendLimitsService;

  /** A service over a fresh memory store with `values` over the shipped defaults. */
  function serviceWith(values: Record<string, unknown> = {}): CodeSendLimitsService {
    return new CodeSendLimitsService(
      buildConfig(CodeSendLimitsConfig, { values }),
      new MemoryRateLimitStoreDriver(),
      logger,
      clock,
    );
  }

  /** Moves the clock on by `seconds`. */
  function wait(seconds: number): void {
    clock.at = new Date(clock.at.getTime() + seconds * 1000);
  }

  beforeEach(() => {
    clock = new MovableClockDriver();
    logger = new LinesLoggerDriver();
    limits = serviceWith();
  });

  it("ships the STA-3683 defaults", () => {
    const config = buildConfig(CodeSendLimitsConfig);
    expect({ ...config }).toMatchObject({
      windowSeconds: 600,
      dayWindowSeconds: 86_400,
      perAddressPerDay: 10,
      webPerAddress: 3,
      webPerNetwork: 20,
      nativePerAddress: 2,
      nativePerNetwork: 10,
      nativeUnattestedPerAddress: 1,
      nativeUnattestedPerNetwork: 5,
      globalPerMinute: 120,
      retryAfterSeconds: 600,
    });
  });

  it("allows three codes per address in ten minutes on the web, then refuses", async () => {
    for (let index = 0; index < 3; index += 1)
      await limits.check({
        address: "rana@acme.example",
        network: `198.51.100.${index}`,
        tier: WEB,
      });
    const refusal = await refusalOf(
      limits.check({ address: " Rana@Acme.Example ", network: "198.51.100.9", tier: WEB }),
    );
    expect(isRefusal(refusal, RateLimitedError)).toBe(true);
    expect(logger.lines.at(-1)).toEqual({
      level: "warn",
      event: CODE_SEND_LIMITED,
      fields: { reason: "per_address", tier: WEB },
    });
  });

  it("refills the address after the window", async () => {
    for (let index = 0; index < 3; index += 1)
      await limits.check({ address: "rana@acme.example", network: null, tier: WEB });
    wait(600);
    await expect(
      limits.check({ address: "rana@acme.example", network: null, tier: WEB }),
    ).resolves.toBeUndefined();
  });

  it("allows ten codes per address per day, whatever the windows", async () => {
    const roomy = serviceWith({ webPerAddress: 100 });
    for (let index = 0; index < 10; index += 1)
      await roomy.check({ address: "rana@acme.example", network: null, tier: WEB });
    await expect(
      refusalOf(roomy.check({ address: "rana@acme.example", network: null, tier: WEB })),
    ).resolves.toBeInstanceOf(RateLimitedError);
    expect(logger.lines.at(-1)?.fields["reason"]).toBe("per_address_day");
  });

  it("allows twenty sends per network address in ten minutes on the web", async () => {
    for (let index = 0; index < 20; index += 1)
      await limits.check({
        address: `user${index}@acme.example`,
        network: "203.0.113.7",
        tier: WEB,
      });
    await expect(
      refusalOf(limits.check({ address: "new@acme.example", network: "203.0.113.7", tier: WEB })),
    ).resolves.toBeInstanceOf(RateLimitedError);
    expect(logger.lines.at(-1)?.fields["reason"]).toBe("per_network");
  });

  it("counts an IPv6 caller by its /64, so new addresses in one prefix share the limit", async () => {
    for (let index = 0; index < 20; index += 1)
      await limits.check({
        address: `a${index}@acme.example`,
        network: `2001:db8:1:2::${(index + 1).toString(16)}`,
        tier: WEB,
      });
    await expect(
      refusalOf(
        limits.check({ address: "new@acme.example", network: "2001:db8:1:2:ffff::9", tier: WEB }),
      ),
    ).resolves.toBeInstanceOf(RateLimitedError);
    expect(logger.lines.at(-1)?.fields["reason"]).toBe("per_network");
    // the next /64 is another network
    await expect(
      limits.check({ address: "new@acme.example", network: "2001:db8:1:3::1", tier: WEB }),
    ).resolves.toBeUndefined();
  });

  it("gives native clients tighter limits, and unattested native clients the strictest", async () => {
    for (let index = 0; index < 2; index += 1)
      await limits.check({ address: "a@acme.example", network: null, tier: CodeSendTier.Native });
    await expect(
      refusalOf(
        limits.check({ address: "a@acme.example", network: null, tier: CodeSendTier.Native }),
      ),
    ).resolves.toBeInstanceOf(RateLimitedError);

    await limits.check({
      address: "b@acme.example",
      network: null,
      tier: CodeSendTier.NativeUnattested,
    });
    await expect(
      refusalOf(
        limits.check({
          address: "b@acme.example",
          network: null,
          tier: CodeSendTier.NativeUnattested,
        }),
      ),
    ).resolves.toBeInstanceOf(RateLimitedError);

    for (let index = 0; index < 5; index += 1)
      await limits.check({
        address: `u${index}@acme.example`,
        network: "192.0.2.1",
        tier: CodeSendTier.NativeUnattested,
      });
    await expect(
      refusalOf(
        limits.check({
          address: "z@acme.example",
          network: "192.0.2.1",
          tier: CodeSendTier.NativeUnattested,
        }),
      ),
    ).resolves.toBeInstanceOf(RateLimitedError);
  });

  it("trips the global brake, refuses every send and alerts once a minute", async () => {
    const tight = serviceWith({ globalPerMinute: 5 });
    for (let index = 0; index < 5; index += 1)
      await tight.check({ address: `u${index}@acme.example`, network: null, tier: WEB });
    for (let index = 0; index < 3; index += 1)
      await expect(
        refusalOf(tight.check({ address: `v${index}@acme.example`, network: null, tier: WEB })),
      ).resolves.toBeInstanceOf(RateLimitedError);
    const alerts = logger.lines.filter((line) => line.event === CODE_SEND_BRAKE);
    expect(alerts).toEqual([
      { level: "error", event: CODE_SEND_BRAKE, fields: { tier: WEB, globalPerMinute: 5 } },
    ]);
    expect(logger.lines.at(-1)?.fields["reason"]).toBe("global_brake");
  });

  it("spends nothing wider on a refused send, so one caller cannot trip the brake", async () => {
    const tight = serviceWith({
      globalPerMinute: 5,
      webPerNetwork: 2,
      webPerAddress: 100,
      perAddressPerDay: 100,
    });
    // one caller hammers the endpoint: two sends pass, every later one is refused per network
    for (let index = 0; index < 50; index += 1)
      await refusalOf(
        tight.check({ address: `x${index}@acme.example`, network: "203.0.113.7", tier: WEB }),
      );
    expect(logger.lines.filter((line) => line.event === CODE_SEND_BRAKE)).toEqual([]);
    // members elsewhere still get the three sends the brake has left
    for (let index = 0; index < 3; index += 1)
      await expect(
        tight.check({
          address: `m${index}@acme.example`,
          network: `198.51.100.${index}`,
          tier: WEB,
        }),
      ).resolves.toBeUndefined();
  });

  it("keeps the daily quota of an address its short window refused", async () => {
    const tight = serviceWith({ webPerAddress: 1, perAddressPerDay: 2 });
    await tight.check({ address: "rana@acme.example", network: null, tier: WEB });
    for (let index = 0; index < 5; index += 1)
      await refusalOf(tight.check({ address: "rana@acme.example", network: null, tier: WEB }));
    wait(600);
    // the refused sends spent nothing of the day: the second daily send still passes after the window
    await expect(
      tight.check({ address: "rana@acme.example", network: null, tier: WEB }),
    ).resolves.toBeUndefined();
  });

  it("answers every refusal alike, with no bucket numbers, and a known and an unknown address alike", async () => {
    const tight = serviceWith({ globalPerMinute: 3, webPerAddress: 1, webPerNetwork: 1 });
    const refusals = [];
    // per address: a "known" member's address, sent twice
    await tight.check({ address: "member@acme.example", network: null, tier: WEB });
    refusals.push(
      await refusalOf(tight.check({ address: "member@acme.example", network: null, tier: WEB })),
    );
    // per address: an address no account has, sent twice; the service never looks accounts up
    await tight.check({ address: "nobody@acme.example", network: null, tier: WEB });
    refusals.push(
      await refusalOf(tight.check({ address: "nobody@acme.example", network: null, tier: WEB })),
    );
    // per network: the second send from one network address
    await tight.check({ address: "c@acme.example", network: "192.0.2.9", tier: WEB });
    refusals.push(
      await refusalOf(tight.check({ address: "d@acme.example", network: "192.0.2.9", tier: WEB })),
    );
    // the global brake: three sends went through this minute
    refusals.push(
      await refusalOf(tight.check({ address: "e@acme.example", network: null, tier: WEB })),
    );
    expect(
      logger.lines
        .filter((line) => line.event === CODE_SEND_LIMITED)
        .map((line) => line.fields["reason"]),
    ).toEqual(["per_address", "per_address", "per_network", "global_brake"]);
    const answers = refusals.map((refusal) => ({
      type: (refusal as RateLimitedError).constructor,
      code: (refusal as RateLimitedError).code,
      message: (refusal as RateLimitedError).message,
      headers: rateLimitHeaders(refusal),
    }));
    expect(
      new Set(answers.map((answer) => JSON.stringify({ ...answer, type: undefined }))).size,
    ).toBe(1);
    expect(answers[0]).toEqual({
      type: RateLimitedError,
      code: "rate_limited",
      message: (refusals[0] as RateLimitedError).message,
      headers: { "Retry-After": "600", "RateLimit-Reset": "600" },
    });
  });

  it("never writes the address into a log line", async () => {
    const tight = serviceWith({ webPerAddress: 1 });
    await tight.check({ address: "rana@acme.example", network: "203.0.113.7", tier: WEB });
    await refusalOf(
      tight.check({ address: "rana@acme.example", network: "203.0.113.7", tier: WEB }),
    );
    expect(JSON.stringify(logger.lines)).not.toContain("rana@acme.example");
    expect(JSON.stringify(logger.lines)).not.toContain("203.0.113.7");
  });

  it("lets the send through and logs when the store fails", async () => {
    const broken = new CodeSendLimitsService(
      buildConfig(CodeSendLimitsConfig),
      new BrokenStoreDriver(),
      logger,
      clock,
    );
    await expect(
      broken.check({ address: "rana@acme.example", network: null, tier: WEB }),
    ).resolves.toBeUndefined();
    expect(logger.lines.map((line) => [line.level, line.event])).toEqual([
      ["error", CODE_SEND_LIMITS_UNAVAILABLE],
    ]);
  });
});
