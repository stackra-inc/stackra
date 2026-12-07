/**
 * Stackra file contract:
 * Purpose: the `MeterServiceChannel` port: how `ServiceMeterTotalsDriver` asks the usage service for one meter's total
 *          in the call's own scope, without this package depending on a client runtime.
 * Boundary: an abstract class that is its own token; one read. `@stackra/clients` ships the driver over the host's
 *           `ClientTransport` (`TransportMeterServiceChannelDriver`, which calls `usage.meters.meter.total@1`). The
 *           scope is never an argument: the transport carries the call's own scope, so no caller can ask for another
 *           tenant's usage.
 * Runtime: isomorphic
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07); ADR 0263 (ports and drivers); ADR 0260
 *                     (decision 6); STA-3542.
 */
import { Port } from "@stackra/contracts";

import type { MeterTotalWire } from "#contracts/types/meter-total-wire.type";

/**
 * Reads one meter's total in the call's scope from the usage service.
 *
 * @example
 * const wire = await channel.total("ai.tokens", from, to);
 */
export abstract class MeterServiceChannel extends Port {
  /**
   * The usage service's total of `meter` over `[from, to)` in the call's own scope.
   *
   * @param meter - the meter's name (`ai.tokens`).
   * @param from - the window's start, inclusive.
   * @param to - the window's end, exclusive.
   * @throws Error when the usage service cannot be reached or refuses; the reader then fails closed.
   */
  abstract total(meter: string, from: Date, to: Date): Promise<MeterTotalWire>;
}
