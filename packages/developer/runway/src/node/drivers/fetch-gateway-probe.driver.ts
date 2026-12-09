/**
 * Stackra file contract:
 * Purpose: `FetchGatewayProbeDriver`, the `fetch` driver of the `GatewayProbe` port (STA-3856): one GET of a public
 *          URL with a timeout, answering the HTTP status, or `0` when the host did not answer (DNS, TLS, timeout).
 * Boundary: a GET with no credential and no body; the response body is dropped unread. Calls only the URL it is given.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import { Driver } from "@stackra/container";

import { GatewayProbe } from "#core/ports/gateway-probe.port";

/**
 * GETs over `fetch`.
 *
 * @example
 * await new FetchGatewayProbeDriver().status("https://api.os.staging.figentra.com/healthz"); // 200
 */
export class FetchGatewayProbeDriver extends Driver(GatewayProbe) {
  /** How long one GET may take, in milliseconds. */
  timeoutMs = 10_000;

  /** The status, or `0` when the host did not answer. */
  override async status(url: string): Promise<number> {
    try {
      const response = await fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      // Drop the body: only the status is kept.
      await response.body?.cancel();
      return response.status;
    } catch {
      return 0;
    }
  }
}
