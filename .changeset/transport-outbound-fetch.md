---
"@stackra/transport": minor
---

`outboundFetch(input, init)`, the one way a Stackra package calls a server outside its process (ADR 0260 amendment 2026-12-09, STA-3923). It is `fetch` with a timeout per call site (`init.timeout`, default `OUTBOUND_DEFAULTS.timeout`, 10 s; `authTimeout`, 5 s, for JWKS, OIDC discovery and token exchanges), the caller's `signal` combined with that timeout, retries only for a request that is safe to repeat after a transient failure (at most `OUTBOUND_DEFAULTS.attempts`, 2, with the shared backoff), and catalogued refusals: `request_timed_out`, the new `upstream_unreachable` (`UpstreamUnreachableError`), and through the new `requireOk`, `upstream_failed` (`UpstreamFailedError`, a 5xx or 429) and `upstream_refused` (`UpstreamRefusedError`, any other 4xx). Each carries the host and status, never the path or a body. It is built from `createTransport`, `retry` and `timeout` and behaves the same on Node, Workers, browsers and Hermes.

Also new: `isOutboundTimeout`, the check for a package's timeout config field (a `Duration` above zero, at most 5 minutes); `awsClientOptions({ timeout })`, the request timeout, a 3 s connection timeout and the attempt cap for an AWS SDK v3 client, spread into its options; and `addOutboundObserver`, the extension point where the observability work adds duration and outcome metrics (it builds none itself).

Upgrade note: nothing changes for existing callers of the transport pipeline. A package that adopts `outboundFetch` gains a `Duration` timeout field in its own configuration, named in that package's changeset.
