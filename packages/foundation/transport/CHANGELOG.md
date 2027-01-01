# @stackra/transport

## 0.39.0

### Patch Changes

- @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/errors@0.38.0

## 0.37.1

### Patch Changes

- @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1

## 0.37.0

### Minor Changes

- 7743733: `outboundFetch(input, init)`, the one way a Stackra package calls a server outside its process (ADR 0260 amendment 2026-12-09, STA-3923). It is `fetch` with a timeout per call site (`init.timeout`, default `OUTBOUND_DEFAULTS.timeout`, 10 s; `authTimeout`, 5 s, for JWKS, OIDC discovery and token exchanges), the caller's `signal` combined with that timeout, retries only for a request that is safe to repeat after a transient failure (at most `OUTBOUND_DEFAULTS.attempts`, 2, with the shared backoff), and catalogued refusals: `request_timed_out`, the new `upstream_unreachable` (`UpstreamUnreachableError`), and through the new `requireOk`, `upstream_failed` (`UpstreamFailedError`, a 5xx or 429) and `upstream_refused` (`UpstreamRefusedError`, any other 4xx). Each carries the host and status, never the path or a body. It is built from `createTransport`, `retry` and `timeout` and behaves the same on Node, Workers, browsers and Hermes.
  
  Also new: `isOutboundTimeout`, the check for a package's timeout config field (a `Duration` above zero, at most 5 minutes); `awsClientOptions({ timeout })`, the request timeout, a 3 s connection timeout and the attempt cap for an AWS SDK v3 client, spread into its options; and `addOutboundObserver`, the extension point where the observability work adds duration and outcome metrics (it builds none itself).
  
  Upgrade note: nothing changes for existing callers of the transport pipeline. A package that adopts `outboundFetch` gains a `Duration` timeout field in its own configuration, named in that package's changeset.

### Patch Changes

- 7d6999a: These members now ship expo 57.0.29, the last release below 57.0.30 (STA-1177): the native members as their `expo`
  peer, and the mobile template line as its `expo` dependency. pnpm's trust policy refused expo 57.0.30 and 57.0.31
  because their trust evidence changed, and the mobile catalog stays below 57.0.30 until that change is explained. An
  app on expo 57.0.30 sees a peer warning from the native members until it moves to 57.0.29.
- 8e10606: `timeout` now refuses with `RequestTimedOutError` at the deadline even when the transport below never honours the
  abort. It used to wait for that transport to reject after the abort. When the platform's request copy lost the abort
  signal to garbage collection, or a custom fetch ignored it, the call hung forever. Nothing changes for a transport
  that honours its signal.
- Updated dependencies [4c69ecf]
- Updated dependencies [32bd94a]
  - @stackra/contracts@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1

## 0.36.0

### Patch Changes

- @stackra/errors@0.36.0
  - @stackra/contracts@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [31613c2]
  - @stackra/contracts@0.35.0
  - @stackra/errors@0.35.0

## 0.34.0

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [fd33bf4]
  - @stackra/contracts@0.34.0
  - @stackra/errors@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/errors@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/errors@0.33.0

## 0.32.0

### Patch Changes

- @stackra/errors@0.32.0
  - @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/errors@0.30.0

## 0.29.0

### Patch Changes

- @stackra/errors@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0

## 0.27.0

### Patch Changes

- @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0

## 0.26.0

### Patch Changes

- @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0

## 0.25.0

### Patch Changes

- @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0

## 0.24.0

### Patch Changes

- @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0

## 0.23.0

### Patch Changes

- @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0

## 0.22.0

### Patch Changes

- @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/errors@0.21.0

## 0.20.0

### Patch Changes

- @stackra/errors@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/errors@0.19.0

## 0.18.1

### Patch Changes

- @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1

## 0.18.0

### Patch Changes

- @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0

## 0.17.2

### Patch Changes

- @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2

## 0.17.1

### Patch Changes

- @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1

## 0.17.0

### Patch Changes

- @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0

## 0.16.0

### Patch Changes

- @stackra/errors@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0

## 0.14.4

### Patch Changes

- @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4

## 0.14.3

### Patch Changes

- @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3

## 0.14.2

### Patch Changes

- @stackra/errors@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1

## 0.14.0

### Patch Changes

- @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0

## 0.13.0

### Patch Changes

- @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0

## 0.12.0

### Patch Changes

- @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0

## 0.11.1

### Patch Changes

- @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1

## 0.11.0

### Patch Changes

- @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
  - @stackra/errors@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [2e43c48]
  - @stackra/contracts@0.9.0
  - @stackra/errors@0.9.0

## 0.8.0

### Patch Changes

- @stackra/errors@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1

## 0.7.0

### Patch Changes

- @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0

## 0.6.1

### Patch Changes

- @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1

## 0.6.0

### Patch Changes

- @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0

## 0.5.1

### Patch Changes

- @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1

## 0.5.0

### Patch Changes

- @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [9c8d108]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
  - @stackra/contracts@0.4.0
  - @stackra/errors@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0

## 0.2.0

### Minor Changes

- 9085c41: OTLP for all three signals (ADR 0184 decision 1, STA-1572). `@stackra/contracts`: `Tracer` gains
  `continueTrace(carrier, work)` and `traceparent()` (implementers of `Tracer` must add both; `NoopTracerDriver` runs the
  work and names no parent), the `TraceCarrier` type, and a new `Metrics` port (counter, histogram, gauge) with
  `NoopMetricsDriver`. `@stackra/logger`: `OtlpTracerDriver` (spans to `/v1/traces`, nesting through
  `AsyncLocalStorage`, W3C trace continuation, the edge request id on every span, `traceSampleRatio` sampling) and
  `OtlpMetricsDriver` (cumulative sums, gauges and explicit-bucket histograms to `/v1/metrics` every
  `metricIntervalMs`), `parseTraceparent` and `formatTraceparent`; `OtlpConfig` adds `traceSampleRatio` and
  `metricIntervalMs`; the log reporter shares the batching sender, counts what it drops (`dropped`) and flushes on
  shutdown. `@stackra/transport`: the `traceContext(tracer)` middleware and `TRANSPORT_HEADERS.traceparent`.
  `@stackra/app`: the server `createApp` continues each request's trace (its `traceparent` and `x-figentra-request-id`,
  taken once the guards pass) when a `Tracer` is bound.

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [9085c41]
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0

## 0.1.0

### Minor Changes

- 150fa18: `retry` takes the contracts `RetryPolicy` plus `maxWait`: `delay(attempt)` became `base`/`max`/`multiplier`/`jitter`
  (200 ms doubling to 5 s by default, unchanged) and the `network`/`refused` switches became `retryOn`
  (`RetryOn.Network` retries no refusal). (stackra-223)
- 2787c1e: Add `@stackra/transport`, the HTTP client pipeline under the generated clients: `createTransport` folds middleware over
  the platform's `fetch` with standard `Request` and `Response`; `stackraVersion` pins the dated `Stackra-Version`
  header; `bearerToken` sends the access token from a source asked per request; `idempotencyKey` gives every write one
  `Idempotency-Key` kept across retries; `retry` repeats only what is safe to repeat, after a network failure, a
  `RequestTimedOutError` or a status of a retryable `ErrorKind`, honouring `Retry-After` and `retryable: false`;
  `timeout` aborts a request whose response does not arrive in time; `readNdjson` and `readServerSentEvents` read
  streamed bodies and cancel them when the consumer stops; `TRANSPORT_HEADERS` names the headers; and `./native` adds
  `nativeFetch`, the streaming terminal fetch on Expo.

### Patch Changes

- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [396e384]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [3b19f6d]
- Updated dependencies [150fa18]
- Updated dependencies [e756399]
- Updated dependencies [d19a3d5]
  - @stackra/contracts@0.1.0
  - @stackra/errors@0.1.0

Written by Changesets on release; never edited by hand.
