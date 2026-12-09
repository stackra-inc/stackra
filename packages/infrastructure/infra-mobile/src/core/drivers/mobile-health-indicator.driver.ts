/**
 * Stackra file contract:
 * Purpose: `MobileHealthIndicatorDriver`, this package's driver of the contracts `HealthIndicator` port (`eas`): the dependency is
 *          up when the EAS update endpoint of the app's Expo project answers, so installed apps can fetch updates. One GET, bounded by `healthTimeout` (5 s) and sent once; any answer below 500 is `up` (the endpoint is reachable; an unsigned request is refused, as it should be), 429 is `degraded`, 500 and above is `down`.
 * Boundary: `Driver(HealthIndicator)`, so the container records the port it implements. The target is `InfraMobileConfig`, runway data the
 *           wiring injects; no credential is sent and none is read. A failure reports `down` with the host only, never a
 *           response body, and never throws.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 17: each infra package ships its dependency's driver), ADR 0180, ADR 0344,
 *                     registry gaps R-27 and R-36.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the health probe's `healthTimeout` is configuration).
 */
import { Driver } from "@stackra/container";
import { Duration, HealthIndicator, HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import type { InfraMobileConfig } from "#config/infra-mobile.config";

/**
 * The `eas` health indicator: probes the dependency with one bounded GET and maps the answer to a status.
 *
 * @example
 * const indicator = new MobileHealthIndicatorDriver(buildConfig(InfraMobileConfig, { values: { projectId: "0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0" } }));
 * await indicator.check(); // { status: "up", latency: "PT0.12S" }
 */
export class MobileHealthIndicatorDriver extends Driver(HealthIndicator) {
  /** The indicator's name in a health report. */
  override readonly name = "eas";

  private readonly url: string;

  private readonly host: string;

  private readonly timeout: Duration;

  /**
   * @param config - the target, from the runway's `config.infra_mobile`.
   * @throws TypeError when the target is malformed or unset.
   */
  constructor(config: InfraMobileConfig) {
    super();
    this.timeout = config.healthTimeout;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(config.projectId))
      throw new TypeError(`"${config.projectId}" is not an Expo project id (a UUID)`);
    this.url = `https://u.expo.dev/${config.projectId}`;
    this.host = new URL(this.url).host;
  }

  /** One GET against the target. */
  override async check(): Promise<HealthReport> {
    const started = Date.now();
    try {
      // One attempt: a health probe reports this moment, so it is never retried.
      const response = await outboundFetch(this.url, {
        name: "infra_mobile.health",
        method: "GET",
        timeout: this.timeout,
        attempts: 1,
      });
      const latency = Duration.seconds((Date.now() - started) / 1000);
      if (response.status >= 500)
        return {
          status: HealthStatus.Down,
          detail: `${this.host} answered ${response.status}`,
          latency,
        };
      if (response.status === 429)
        return { status: HealthStatus.Degraded, detail: `${this.host} is rate limiting`, latency };
      return { status: HealthStatus.Up, latency };
    } catch (error) {
      return {
        status: HealthStatus.Down,
        detail: `${this.host} did not answer (${(error as Error).name})`,
      };
    }
  }
}
