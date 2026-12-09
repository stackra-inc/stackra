/**
 * Stackra file contract:
 * Purpose: `GithubHealthIndicatorDriver`, this package's driver of the contracts `HealthIndicator` port (`github`): the dependency is
 *          up when the GitHub API the repository settings are applied through answers. One GET, bounded by `healthTimeout` (5 s) and sent once; any answer below 500 is `up` (the endpoint is reachable; an unsigned request is refused, as it should be), 429 is `degraded`, 500 and above is `down`.
 * Boundary: `Driver(HealthIndicator)`, so the container records the port it implements. The target is `InfraGithubConfig`, runway data the
 *           wiring injects; no credential is sent and none is read. A failure reports `down` with the host only, never a
 *           response body, and never throws.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 17: each infra package ships its dependency's driver), ADR 0171,
 *                     registry gaps R-27 and R-36.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the health probe's `healthTimeout` is configuration).
 */
import { Driver } from "@stackra/container";
import { Duration, HealthIndicator, HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import type { InfraGithubConfig } from "#config/infra-github.config";

/**
 * Checks that the GitHub API answers, as the `github` health indicator.
 *
 * @example
 * const indicator = new GithubHealthIndicatorDriver(buildConfig(InfraGithubConfig, { values: { api: "https://api.github.com/" } }));
 * await indicator.check(); // { status: "up", latency: "PT0.12S" }
 */
export class GithubHealthIndicatorDriver extends Driver(HealthIndicator) {
  /** The dependency this indicator reports on. */
  override readonly name = "github";

  private readonly url: string;

  private readonly host: string;

  private readonly timeout: Duration;

  /**
   * @param config - the target, from the runway's `config.infra_github`.
   */
  constructor(config: InfraGithubConfig) {
    super();
    this.timeout = config.healthTimeout;
    this.url = config.api;
    this.host = new URL(this.url).host;
  }

  /** One GET against the target. */
  override async check(): Promise<HealthReport> {
    const started = Date.now();
    try {
      // One attempt: a health probe reports this moment, so it is never retried.
      const response = await outboundFetch(this.url, {
        name: "infra_github.health",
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
