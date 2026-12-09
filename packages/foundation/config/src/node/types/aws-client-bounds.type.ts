/**
 * Stackra file contract:
 * Purpose: `AwsClientBounds`, the options `awsClientBounds` returns for an AWS SDK v3 client of this package: the
 *          attempt cap and the Node HTTP handler's limits.
 * Boundary: a type only, the same shape as `AwsClientOptions` of `@stackra/transport`, which this package cannot
 *           import (that package depends on `@stackra/errors`, which depends on this package).
 * Runtime: node
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O6, STA-3923).
 */

/** The bounds of one AWS SDK client. */
export interface AwsClientBounds {
  /** How many times the SDK tries one request, the first included. */
  readonly maxAttempts: number;
  /** The Node HTTP handler's limits; `throwOnRequestTimeout` makes a slow request fail instead of warn. */
  readonly requestHandler: {
    readonly connectionTimeout: number;
    readonly requestTimeout: number;
    readonly throwOnRequestTimeout: true;
  };
}
