---
"@stackra/ai": patch
---

The page reader, the remote-tool source and the `app_services` model call go through `outboundFetch` (ADR 0260 amendment 2026-12-09, STA-3923), each within a timeout that already existed in configuration or settings: `PageReaderPolicy.timeoutMs`, `RemoteToolPolicy.timeoutMs` and `AiConfig.appServicesTimeoutMs` (60 seconds, longer than the 10 second default because a model may think before its first token). With no fetch injected the two drivers use a bounded default (`policyFetcher`) instead of the platform `fetch`; each request is sent once.

Upgrade note: nothing to change; no new config field. A fetch the service injects (its egress-proxied client) is used as before.
