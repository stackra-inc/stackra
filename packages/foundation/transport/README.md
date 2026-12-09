# @stackra/transport

<!--
Stackra file contract:
Purpose: the package's reader guide: the transport pipeline, its middleware (retry, timeout, idempotency, version), the outbound-call function and the stream readers.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0118; ADR 0138; ADR 0140; ADR 0260; owner D10 2026-10-28 (stackra-223: one RetryPolicy, backoffDelay and Duration).
-->

The HTTP client pipeline under Stackra's generated clients: standard `Request` in, standard `Response` out, through
middleware for the bearer token, retries, timeouts, the `Idempotency-Key` and the `Stackra-Version` header, plus
readers for NDJSON and server-sent-event bodies.

**Tier:** `tier:lib` (`packages/foundation/transport`). Entries `.` and `./native`. Depends on `@stackra/contracts`
and `@stackra/errors`; `expo` is an optional peer of `./native`. Members rarely import it themselves:
`@stackra/clients` builds the transport for every generated client.

## What is here

| Entry      | Symbol                                         | Use                                                              |
| ---------- | ---------------------------------------------- | ---------------------------------------------------------------- |
| `.`        | `createTransport`                              | folds the middleware, outermost first, over the terminal fetch   |
| `.`        | `stackraVersion`                               | pins `Stackra-Version` to a date                                 |
| `.`        | `traceContext`                                 | sends the current span's W3C `traceparent` (a `Tracer`)          |
| `.`        | `bearerToken`                                  | `Authorization: Bearer <token>` from a source asked per request  |
| `.`        | `idempotencyKey`                               | one `Idempotency-Key` per write, kept across retries             |
| `.`        | `retry`                                        | repeats what is safe to repeat after a failure, a 429 or a 503   |
| `.`        | `timeout`                                      | aborts when no response arrives in time (`RequestTimedOutError`) |
| `.`        | `readNdjson`, `readServerSentEvents`           | stream readers                                                   |
| `.`        | `RequestTimedOutError`, `TRANSPORT_HEADERS`    | the timeout refusal and the header names                         |
| `.`        | `Transport`, `Middleware`, `RetryOptions`, ... | types                                                            |
| `.`        | `outboundFetch`                                | every call to a server outside the process: timeout, abort, retry |
| `.`        | `requireOk`                                    | an error status as `upstream_failed` or `upstream_refused`       |
| `.`        | `OUTBOUND_DEFAULTS`, `isOutboundTimeout`       | the default timeouts and attempts, and the config check          |
| `.`        | `awsClientOptions`                             | the timeouts and attempt cap of an AWS SDK v3 client             |
| `.`        | `addOutboundObserver`                          | the observability hook: every outbound call's outcome            |
| `.`        | `Upstream{Unreachable,Failed,Refused}Error`    | the outbound refusals                                            |
| `./native` | `nativeFetch`                                  | the terminal fetch on Expo, whose body streams                   |

## Building a transport

```ts
import { Duration } from "@stackra/contracts";
import {
  bearerToken,
  createTransport,
  idempotencyKey,
  retry,
  stackraVersion,
  timeout,
} from "@stackra/transport";

const send = createTransport({
  middleware: [
    stackraVersion("2027-03-01"),
    bearerToken(() => session.accessToken),
    idempotencyKey(), // outside retry: every attempt carries the same key
    retry({ attempts: 3 }),
    timeout(Duration.seconds(30)), // inside retry: every attempt gets the full time
  ],
});

const response = await send(new Request(`${apiUrl}/orders`, { method: "POST", body }));
```

`retry` never repeats a `POST` or `PATCH` without an `Idempotency-Key`. It retries a fetch failure, a
`RequestTimedOutError`, and the statuses of the retryable `ErrorKind`s (429, 503), honouring `Retry-After` up to
`maxWait` and an envelope that says `retryable: false`. Its options are the contracts `RetryPolicy` plus `maxWait`:
`base` 200 ms doubling, `max` 5 s when left out, and `retryOn: RetryOn.Network` retries no refusal (it replaced the
`network`, `refused` and `delay` options in stackra-223).

On Expo, pass `fetch: nativeFetch` from `@stackra/transport/native`; React Native's own fetch buffers the whole body.

## Outbound calls

Every call a Stackra package makes to a server it does not run in-process (a third-party API, an identity provider, a
webhook, a model endpoint, an export sink) goes through `outboundFetch` (ADR 0260, amendment 2026-12-09). The
`stackra/no-raw-fetch` lint rule refuses the global `fetch` anywhere else under `packages/`.

```ts
import { outboundFetch, requireOk } from "@stackra/transport";

const response = await requireOk(
  await outboundFetch(`${host}/flags/?v=2`, {
    name: "feature_flags.posthog", // the call site, for observers and metrics
    timeout: config.posthogTimeout, // from the package's configuration, never a literal
    method: "POST",
    body: JSON.stringify(payload),
    signal, // the caller's own cancellation, when it has one
  }),
);
```

| Guarantee    | What it does                                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| Timeout      | each attempt gets `timeout` for its response headers; `OUTBOUND_DEFAULTS.timeout` (10 s) when absent           |
| Cancellation | the caller's `signal` is combined with the timeout; its abort ends the call at once as the platform's `AbortError` |
| Retries      | only a request safe to repeat (idempotent method or `Idempotency-Key`), only after a network failure, a timeout, a 429 or a 503, with backoff, at most `attempts` (2) in all |
| Errors       | `request_timed_out`, `upstream_unreachable`; and through `requireOk`, `upstream_failed` (5xx, 429) and `upstream_refused` (other 4xx). Host and status only, never the path or a body |

Defaults (`OUTBOUND_DEFAULTS`): `timeout` 10 s, `authTimeout` 5 s for a call on the authenticated-request or sign-in
path (JWKS, OIDC discovery, a token exchange), `attempts` 2, `connectTimeout` 3 s for AWS SDK clients, and
`maxTimeout` 5 min, the most a configuration may set. A package's timeout field is a `Duration` with one of these
values as its default, checked with `z.custom<Duration>(isOutboundTimeout)`. The shape class writes the value as a
literal (`keysTimeout: Duration = Duration.seconds(5)`), because `stackra gen` reads only constant defaults
(`shape_default_not_constant`); the zod constant may name `OUTBOUND_DEFAULTS` itself.

An AWS SDK v3 client is built with the same bounds: `new S3Client({ ...awsClientOptions({ timeout }), region })`
(`stackra/aws-client-options` refuses one without it).

**Observability.** `addOutboundObserver(observer)` tells `observer` every settled call: name, method, host, result
(`ok`, `status`, `timeout`, `unreachable`, `aborted`, `error`), status, attempts and milliseconds. It records nothing
itself; the observability work registers the observer that writes spans and metrics. An observer that throws is ignored.

**Tests.** Pass a fake terminal as `init.fetch`, or stub the global `fetch` (read on every call); it receives one
`Request`. Use fake timers to prove a timeout.

## Streams

```ts
for await (const value of readNdjson(response)) rows.push(OrderRow.parse(value)); // values are unknown: parse them
for await (const { event, data } of readServerSentEvents(response))
  if (event === "delta") append(data);
```

Stopping a loop early cancels the body. `timeout` times the wait for the response headers, so it never cuts a stream
that has started.

Governing ADRs: 0118 (`Stackra-Version`), 0138 (idempotency), 0140 (kinds and statuses), 0260 (clients; amendment
2026-12-09, outbound calls), 0294
(decision 15), 0127 (2026-10-24 note).
