/**
 * Stackra file contract:
 * Purpose: `MemoryGatewayProbeDriver`, the in-memory driver of the `GatewayProbe` port (STA-3856): statuses by URL from
 *          a map (404 for a URL it does not know) and every URL asked, in order, for tests of the smoke stage.
 * Boundary: calls nothing outside the process.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import { Driver } from "@stackra/container";

import { GatewayProbe } from "#core/ports/gateway-probe.port";

/**
 * Statuses from a map.
 *
 * @example
 * const probe = new MemoryGatewayProbeDriver();
 * probe.statuses.set("https://api.os.staging.figentra.com/healthz", 200);
 */
export class MemoryGatewayProbeDriver extends Driver(GatewayProbe) {
  /** The status of each URL; a test seeds them. */
  readonly statuses = new Map<string, number>();

  /** Every URL asked, in order. */
  readonly asked: string[] = [];

  /** The seeded status, or 404. */
  override async status(url: string): Promise<number> {
    this.asked.push(url);
    return this.statuses.get(url) ?? 404;
  }
}
