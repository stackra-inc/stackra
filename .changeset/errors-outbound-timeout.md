---
"@stackra/errors": minor
---

`SentryConfig.timeoutMs` (default 10000, 100 to 60000), how long one Sentry send waits; a slower send is abandoned and the report dropped (ADR 0260 amendment 2026-12-09, STA-3923). This package cannot call `outboundFetch` (`@stackra/transport` depends on it), so the reporter bounds its own request through an `AbortController`.

Upgrade note: nothing to change; the default is 10 seconds.
