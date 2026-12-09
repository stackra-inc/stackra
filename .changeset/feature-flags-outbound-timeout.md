---
"@stackra/feature-flags": minor
---

The `posthog` flag provider goes through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09), so a hung PostHog no longer holds a flag read forever. `FeatureFlagsConfig` gains `posthogTimeout`, a `Duration` above zero and at most five minutes, default `PT10S`. A hang ends as `request_timed_out`, an unreachable PostHog as `upstream_unreachable`, and an error status, which used to throw a raw `Error` ("HTTP 503"), is now the catalogued `upstream_failed` (a 5xx or 429, retryable) or `upstream_refused`; the reader keeps the last values on any of them. Upgrade note: a host sets `posthogTimeout` only to change the 10 s; code that matched the old "HTTP 503" message matches the refusal codes instead (STA-3923).
