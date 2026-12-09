/**
 * Stackra file contract:
 * Purpose: `awsClientBounds(timeoutMs, attempts)`, the options that bound an AWS SDK v3 client of this package: a
 *          request timeout from configuration that throws (never only warns), a connection timeout, and a cap on the
 *          SDK's attempts, because the SDK's own defaults set no time limit and a dropped connection would hang the
 *          call, and with it every boot or tenant-key operation waiting behind it.
 * Boundary: a pure function returning the same plain object `awsClientOptions` of `@stackra/transport` returns
 *           (ADR 0260 amendment 2026-12-09, decision O6). This package cannot call that one: `@stackra/transport`
 *           depends on `@stackra/errors`, which depends on this package, so importing it here would make a dependency
 *           cycle. The shape and the 3 second connection timeout are kept equal on purpose (tested), and the
 *           `stackra/aws-client-options` lint exemption of the two drivers that use this names that reason.
 * Runtime: node
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O6, STA-3923); ADR 0171 (AWS accounts per product and
 *                     region); ADR 0173.
 */
import type { AwsClientBounds } from "#node/types/aws-client-bounds.type";

/** Milliseconds to open a connection to AWS, equal to `OUTBOUND_DEFAULTS.connectTimeout` of `@stackra/transport`. */
const CONNECTION_TIMEOUT_MS = 3000;

/**
 * The bounds of one AWS SDK client.
 *
 * @example
 * const kms = new KMS({ ...awsClientBounds(config.timeoutMs, 2), region });
 * @throws RangeError when `timeoutMs` is not above zero or `attempts` is not a whole number of at least 1.
 */
export function awsClientBounds(timeoutMs: number, attempts: number): AwsClientBounds {
  if (!(timeoutMs > 0))
    throw new RangeError(`awsClientBounds needs a timeout above zero, got ${timeoutMs}`);
  if (!Number.isInteger(attempts) || attempts < 1)
    throw new RangeError(
      `awsClientBounds needs a whole number of attempts of at least 1, got ${attempts}`,
    );
  return {
    maxAttempts: attempts,
    requestHandler: {
      connectionTimeout: CONNECTION_TIMEOUT_MS,
      requestTimeout: timeoutMs,
      throwOnRequestTimeout: true,
    },
  };
}
