/**
 * Stackra file contract:
 * Purpose: `awsClientOptions`, the bounding options every AWS SDK v3 client is built with: a request timeout from the
 *          package's configuration, a connection timeout and a cap on the SDK's attempts. It is `outboundFetch`'s
 *          counterpart for calls that go through an AWS SDK client instead of `fetch`.
 * Boundary: a pure function returning a plain object, so this package never imports the AWS SDK. The SDK's own retry
 *           strategy chooses which failures retry (throttling, 5xx, timeouts) with backoff; this caps how many. The
 *           `stackra/aws-client-options` lint rule refuses a `new <AwsClient>(...)` whose options do not come from
 *           here. A caller's cancellation goes on each command (`client.send(command, { abortSignal })`).
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O6, STA-3923).
 */
import { Duration } from "@stackra/contracts";

import { OUTBOUND_DEFAULTS } from "#core/constants/outbound-defaults.constant";
import type { AwsClientOptions } from "#core/types/aws-client-options.type";
import type { AwsClientTimeouts } from "#core/types/aws-client-timeouts.type";

/**
 * The options that bound an AWS SDK client's calls; spread them into the client's configuration.
 *
 * @example
 * const client = new S3Client({ ...awsClientOptions({ timeout: config.timeout }), region });
 * @throws RangeError when a timeout is not above zero or `attempts` is not a whole number of at least 1.
 */
export function awsClientOptions(timeouts: AwsClientTimeouts): AwsClientOptions {
  const {
    timeout,
    connectTimeout = OUTBOUND_DEFAULTS.connectTimeout,
    attempts = OUTBOUND_DEFAULTS.attempts,
  } = timeouts;
  const requestTimeout = Duration.toMilliseconds(timeout);
  const connectionTimeout = Duration.toMilliseconds(connectTimeout);
  if (!(requestTimeout > 0) || !(connectionTimeout > 0))
    throw new RangeError(
      `awsClientOptions needs timeouts above zero, got "${timeout}" and "${connectTimeout}"`,
    );
  if (!Number.isInteger(attempts) || attempts < 1)
    throw new RangeError(
      `awsClientOptions needs a whole number of attempts of at least 1, got ${attempts}`,
    );
  return {
    maxAttempts: attempts,
    requestHandler: { connectionTimeout, requestTimeout, throwOnRequestTimeout: true },
  };
}
