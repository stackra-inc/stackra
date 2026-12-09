/**
 * Stackra file contract:
 * Purpose: `AwsClientOptions`, what `awsClientOptions` returns: the part of an AWS SDK v3 client's configuration that
 *          bounds its calls (`maxAttempts` and the request handler's connection and request timeouts).
 * Boundary: a type only, written structurally so @stackra/transport never depends on the AWS SDK. It is assignable to
 *           every v3 client's configuration (`S3Client`, `KMS`, `SecretsManagerClient`, `ECSClient`), whose
 *           `requestHandler` accepts these options on Node (`NodeHttpHandler`) and on Workers (`FetchHttpHandler`).
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O6, STA-3923).
 */

/** The bounding part of an AWS SDK v3 client's configuration. */
export interface AwsClientOptions {
  /** Attempts in all, the first included. */
  readonly maxAttempts: number;

  /** The request handler's timeouts, in milliseconds. */
  readonly requestHandler: {
    /** The time a connection is given to open. */
    readonly connectionTimeout: number;

    /** The time a request is given to answer. */
    readonly requestTimeout: number;

    /** Throw a timeout error instead of only logging a warning (the SDK's default only warns). */
    readonly throwOnRequestTimeout: true;
  };
}
