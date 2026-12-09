/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/transport, which has several public files, until `stackra gen`
 *          writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. `withHeader`, `readLines`, the method and status sets and the
 *           outbound observer set stay internal. `nativeFetch` is exported from `./native` only (ADR 0294 decision 15: one symbol, one entry).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0127 2026-10-24 note.
 */
export { OUTBOUND_DEFAULTS } from "#core/constants/outbound-defaults.constant";
export { TRANSPORT_HEADERS } from "#core/constants/transport-headers.constant";
export { RequestTimedOutError } from "#core/errors/request-timed-out.error";
export { UpstreamFailedError } from "#core/errors/upstream-failed.error";
export { UpstreamRefusedError } from "#core/errors/upstream-refused.error";
export { UpstreamUnreachableError } from "#core/errors/upstream-unreachable.error";
export { addOutboundObserver } from "#core/functions/add-outbound-observer.function";
export { awsClientOptions } from "#core/functions/aws-client-options.function";
export { bearerToken } from "#core/functions/bearer-token.function";
export { createTransport } from "#core/functions/create-transport.function";
export { idempotencyKey } from "#core/functions/idempotency-key.function";
export { isOutboundTimeout } from "#core/functions/is-outbound-timeout.function";
export { outboundFetch } from "#core/functions/outbound-fetch.function";
export { readNdjson } from "#core/functions/read-ndjson.function";
export { readServerSentEvents } from "#core/functions/read-server-sent-events.function";
export { requireOk } from "#core/functions/require-ok.function";
export { retry } from "#core/functions/retry.function";
export { stackraVersion } from "#core/functions/stackra-version.function";
export { timeout } from "#core/functions/timeout.function";
export { traceContext } from "#core/functions/trace-context.function";
export type { AwsClientOptions } from "#core/types/aws-client-options.type";
export type { AwsClientTimeouts } from "#core/types/aws-client-timeouts.type";
export type { Middleware } from "#core/types/middleware.type";
export type { OutboundInit } from "#core/types/outbound-init.type";
export type { OutboundObserver } from "#core/types/outbound-observer.type";
export type { OutboundOutcome } from "#core/types/outbound-outcome.type";
export type { RetryOptions } from "#core/types/retry-options.type";
export type { ServerSentEvent } from "#core/types/server-sent-event.type";
export type { TokenSource } from "#core/types/token-source.type";
export type { Transport } from "#core/types/transport.type";
export type { TransportOptions } from "#core/types/transport-options.type";
