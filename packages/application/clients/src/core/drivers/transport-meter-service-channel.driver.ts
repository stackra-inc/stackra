/**
 * Stackra file contract:
 * Purpose: `TransportMeterServiceChannelDriver`, `@stackra/entitlements`' `MeterServiceChannel` over the host's
 *          `ClientTransport`: it calls the usage service's `usage.meters.meter.total@1` in the call's own scope and
 *          resolves the decoded answer.
 * Boundary: a read only; the scope is the transport's (the call's session and scope), never an argument. A refusal or
 *           a `TransportError` propagates, and `ServiceMeterTotalsDriver` turns it into a refused quota check (fail
 *           closed).
 * Runtime: isomorphic
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07); ADR 0260 (decisions 3 and 6); ADR 0263 (a
 *                     driver is named by its class); STA-3542.
 */
import { Driver } from "@stackra/container";
import { MeterServiceChannel, type MeterTotalWire } from "@stackra/entitlements/contracts";

import type { ClientTransport } from "#contracts/ports/client-transport.port";
import { GET_METER_TOTAL_QUERY } from "#core/constants/get-meter-total-query.constant";
import { clientRequest } from "#core/functions/client-request.function";

/**
 * The usage service, reached through the host's transport.
 *
 * @example
 * container.bind(MeterServiceChannel, TransportMeterServiceChannelDriver);
 */
export class TransportMeterServiceChannelDriver extends Driver(MeterServiceChannel) {
  /** The host's transport; it carries the call's session and scope. */
  private readonly transport: ClientTransport;

  /**
   * @param transport - the host's transport; it carries the call's session and scope.
   */
  constructor(transport: ClientTransport) {
    super();
    this.transport = transport;
  }

  /** The usage service's total of `meter` over `[from, to)` in the call's own scope. */
  async total(meter: string, from: Date, to: Date): Promise<MeterTotalWire> {
    return (await this.transport.send(
      clientRequest(GET_METER_TOTAL_QUERY, {
        meter,
        from: from.toISOString(),
        to: to.toISOString(),
      }),
    )) as MeterTotalWire;
  }
}
