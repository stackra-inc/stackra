---
"@stackra/identity": minor
---

Every outbound call of the identity package now goes through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09, STA-3923): `ZitadelIdpAdminDriver`, the service-token request (`requestServiceToken`, both `ServiceTokens` drivers) and `GooglePlayIntegrityVerifierDriver` keep their configured `timeoutSeconds` (15, 10 and 5 seconds by default; no new field), now enforced by the transport, and a timeout or network failure is still their own unavailable refusal with the transport's `request_timed_out` or `upstream_unreachable` as its cause. `signInWithProviderNatively` gains a `timeout` option (a `Duration`, default `OUTBOUND_DEFAULTS.authTimeout`, 5 seconds) for the code exchange, which now throws `RequestTimedOutError` when the BFF does not answer in time; its `fetch` option is now the terminal fetch `outboundFetch` sends through (a `Transport`, which the global `fetch` still satisfies).

Upgrade note: pass `timeout` from the app's configuration to `signInWithProviderNatively` to change the 5-second default; a test that stubs the global `fetch` or passes `fetch` now receives one `Request` instead of a URL and an init.
