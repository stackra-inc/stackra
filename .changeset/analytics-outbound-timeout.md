---
"@stackra/analytics": minor
---

The `posthog` and `relay` drivers go through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09), so a hung PostHog or analytics service no longer holds a delivery forever. `AnalyticsConfig` gains `posthogTimeout` (batch capture and each call of a person erasure) and `relayTimeout`, both `Duration`s above zero and at most five minutes, default `PT10S`. A hang ends as `request_timed_out`, an unreachable service as `upstream_unreachable`, and an error status, which used to throw a raw `Error` ("HTTP 503"), is now the catalogued `upstream_failed` (a 5xx or 429, retryable) or `upstream_refused`; the delivery engine retries a batch as before. A person erasure treats a 404 on a delete as already gone, as before. Upgrade note: a host sets the two fields only to change the 10 s; code that matched the old "HTTP 503" message matches the refusal codes instead (STA-3923).
