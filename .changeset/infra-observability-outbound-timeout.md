---
"@stackra/infra-observability": minor
---

The telemetry health indicator's probe now goes through `outboundFetch` (one attempt, never retried) with a configured time, and a probe that waits that long reports `down` (ADR 0260, amendment 2026-12-09, STA-3923).

New configuration field: `healthTimeout` on `infra_observability`, default `5s` (a duration above zero and at most five minutes), replacing the 5 s that was a literal in the driver. It also adds `uptimeTimeout`, default `10s`, for each Better Stack Uptime API call of `uptimeApi` (`applyUptimeMonitors` and `listUptimeMonitors` take a `timeout` option to pass it, and the default `fetch` is now `outboundFetch`).

Upgrade note: the shipped default equals the old literal, so nothing changes unless you set `healthTimeout`; a test that stubbed the global `fetch` now receives one `Request` argument (read `request.url`) instead of `(url, init)`.
