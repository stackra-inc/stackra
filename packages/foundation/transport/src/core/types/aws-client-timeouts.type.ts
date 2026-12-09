/**
 * Stackra file contract:
 * Purpose: `AwsClientTimeouts`, what `awsClientOptions` takes: the request timeout from the package's configuration,
 *          and optionally the connection timeout and the SDK's attempts.
 * Boundary: a type only. The values come from the owning package's configuration; a call site never writes a literal.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O6: AWS SDK clients, STA-3923).
 */
import type { Duration } from "@stackra/contracts";

/** The timeouts and attempts of one AWS SDK client. */
export interface AwsClientTimeouts {
  /** The time each SDK request is given, from the package's configuration. */
  readonly timeout: Duration;

  /** The time a connection is given to open; `OUTBOUND_DEFAULTS.connectTimeout` (3 s) when absent. */
  readonly connectTimeout?: Duration;

  /**
   * Attempts in all, the first included; `OUTBOUND_DEFAULTS.attempts` when absent. The SDK's own retry strategy
   * decides which errors are transient (throttling, 5xx, timeouts) and backs off between attempts.
   */
  readonly attempts?: number;
}
