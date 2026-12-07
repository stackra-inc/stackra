/**
 * Stackra file contract:
 * Purpose: `ServiceMeterTotalsDriver`, the `MeterTotals` a service binds when the usage service (Figentra Billing's
 *          `usage`) owns its meters: it asks through `MeterServiceChannel` (`@stackra/clients`'
 *          `TransportMeterServiceChannelDriver` calls `usage.meters.meter.total@1`) and caches each answer for the
 *          `maxAgeSeconds` it carries, so a quota check reads the same totals the usage service bills from.
 * Boundary: fails closed. A failed call, an answer for another scope, meter or window, or a total that is not a finite
 *           number throws, so the plan check refuses the quota-gated call instead of letting it run unmetered; nothing
 *           failed is cached, so the next check asks again. A platform-wide read (`undefined` scope) throws too: the
 *           usage service meters tenants only. The cache is per process and per (scope, meter, window); the usage
 *           service decides how stale an answer may be, so the staleness is its setting, never a number here. Lapsed
 *           answers are dropped whenever a new one is cached, so a long-lived process that sees many scopes and
 *           windows keeps only the answers still fresh, never one per scope it ever checked.
 * Runtime: isomorphic
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07: a host picks the Postgres rollup or the
 *                     usage service by config); ADR 0263 (a driver is named by its class); ADR 0260 (decision 6);
 *                     STA-3542.
 */
import { Driver } from "@stackra/container";
import type { Clock, PublicId } from "@stackra/contracts";

import type { MeterServiceChannel } from "#contracts/ports/meter-service-channel.port";
import { MeterTotals } from "#contracts/ports/meter-totals.port";
import type { MeterTotalWire } from "#contracts/types/meter-total-wire.type";

/** One cached answer: the total and the epoch millisecond it lapses at. */
interface CachedTotal {
  readonly total: number;
  readonly until: number;
}

/**
 * Meter totals from the usage service, cached briefly.
 *
 * @example
 * container.bind(MeterServiceChannel, TransportMeterServiceChannelDriver);
 * container.bind(MeterTotals, ServiceMeterTotalsDriver);
 */
export class ServiceMeterTotalsDriver extends Driver(MeterTotals) {
  /** The usage service's `meter.total`, in the call's own scope. */
  private readonly channel: MeterServiceChannel;

  /** The time a cached answer lapses against. */
  private readonly clock: Clock;

  /** `scope|meter|from|to` to its answer and the time it lapses. */
  private readonly cache = new Map<string, CachedTotal>();

  /**
   * @param channel - the usage service's `meter.total`, in the call's own scope.
   * @param clock - the time a cached answer lapses against.
   */
  constructor(channel: MeterServiceChannel, clock: Clock) {
    super();
    this.channel = channel;
    this.clock = clock;
  }

  /**
   * Implements `MeterTotals.total`, documented there.
   *
   * @throws RangeError for a platform-wide read (no scope), which the usage service never meters.
   * @throws Error when the usage service cannot be reached, refuses, or answers for another scope, meter or window,
   *         or with a total that is not a finite number.
   */
  async total(meter: string, scope: PublicId | undefined, from: Date, to: Date): Promise<number> {
    if (scope === undefined)
      throw new RangeError(
        `${meter} has no platform-wide total: the usage service meters a scope, so bind the postgres driver for it`,
      );
    const key = `${scope}|${meter}|${from.toISOString()}|${to.toISOString()}`;
    const now = this.clock.now().getTime();
    const cached = this.cache.get(key);
    if (cached !== undefined && cached.until > now) return cached.total;
    let wire: MeterTotalWire;
    try {
      wire = await this.channel.total(meter, from, to);
    } catch (error) {
      // fail closed: the quota-gated call stops here, and nothing is cached so the next check asks again
      throw new Error(`the usage service could not total ${meter}, so the quota check refuses`, {
        cause: error,
      });
    }
    // the channel asks in the call's own scope; an answer for anything else is never trusted
    if (
      wire.scopeId !== scope ||
      wire.meter !== meter ||
      wire.from !== from.toISOString() ||
      wire.to !== to.toISOString()
    )
      throw new Error(`the usage service answered ${meter} for another scope or window`);
    if (!Number.isFinite(wire.total))
      throw new Error(`the usage service answered ${meter} with a total that is not a number`);
    if (wire.maxAgeSeconds > 0) {
      this.dropLapsed(now);
      this.cache.set(key, { total: wire.total, until: now + wire.maxAgeSeconds * 1000 });
    }
    return wire.total;
  }

  /**
   * Drops every cached answer that has lapsed by `now`, so the cache holds only fresh answers. Called before each
   * write; the live entries are bounded by the scopes checked within the longest max age the usage service sends.
   *
   * @param now - the epoch millisecond to compare each answer's lapse time against.
   */
  private dropLapsed(now: number): void {
    for (const [key, cached] of this.cache) if (cached.until <= now) this.cache.delete(key);
  }
}
