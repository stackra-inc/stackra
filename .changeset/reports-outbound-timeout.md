---
"@stackra/reports": minor
---

The HTTP forecaster and the PostHog product-analytics driver go through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09), so a hung service no longer waits forever. `config.reports` gains `forecast.timeout` and `posthog.timeout`, both `Duration`s above zero and at most five minutes, default `PT30S` (above the ordinary 10 s: both compute over a whole range or batch of series before they answer). A hang, an unreachable service and an error status are each still the port's own `ForecastUnavailableError` or `ProductAnalyticsUnavailableError`, now with the transport's refusal (`request_timed_out`, `upstream_unreachable`, `upstream_failed` or `upstream_refused`) as the `cause`. Upgrade note: a host that overrides `forecast` or `posthog` as a whole object in its `ReportsConfig` adds `timeout` (or spreads the base value) (STA-3923).
