---
"@stackra/queue": patch
---

`HeartbeatService` sends each heartbeat through `outboundFetch` (ADR 0260 amendment 2026-12-09, STA-3923), within the existing `HeartbeatConfig.timeout` (default `PT3S`); the service still does its own in-call retries inside that one limit, and a beat still never throws.

Upgrade note: nothing to change; no new config field. A failed beat's logged `error` name for a network failure is now the transport's refusal name (`UpstreamUnreachableError`) instead of `TypeError`; a beat that ran out of time still logs `TimeoutError`. `@stackra/queue` now depends on `@stackra/transport`.
