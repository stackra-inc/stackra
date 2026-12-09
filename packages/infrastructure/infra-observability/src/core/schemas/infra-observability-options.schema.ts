/**
 * Stackra file contract:
 * Purpose: `InfraObservabilityOptions`, the options shape of `InfraObservabilityConfig`: the target `ObservabilityHealthIndicatorDriver` probes.
 * Boundary: a shape class: fields and defaults only; `InfraObservabilityConfig$` mirrors it and is the schema `buildConfig` validates
 *           with. The runway's `config.infra_observability` layer sets the target per environment (ADR 0402 decision 5).
 * Runtime: isomorphic
 * Governing contract: ADR 0402 (decision 5: the wiring passes the target from runway data); ADR 0294 (decision 19).
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the health probe's `healthTimeout` is configuration).
 */
import { Duration } from "@stackra/contracts";
import { Schema } from "@stackra/validation";

/** The options of `InfraObservabilityConfig`. */
export class InfraObservabilityOptions extends Schema {
  /** The telemetry endpoint (an `https://` URL), which the health driver probes; empty until the runway sets it. */
  url = "";

  /**
   * The time the health probe is given for the target's answer: `5s`, because a health check that waits longer than
   * a probe's own interval reports nothing; a slower target is `down` for that look. At most five minutes.
   */
  healthTimeout: Duration = Duration.seconds(5);

  /**
   * The time one Better Stack Uptime API call (`uptimeApi`: the monitor list, a create or an update) is given for its
   * response headers: `10s`, the ordinary outbound default, because the API answers a monitor write within a second
   * or two and the CLI waits on it. At most five minutes.
   */
  uptimeTimeout: Duration = Duration.seconds(10);
}
