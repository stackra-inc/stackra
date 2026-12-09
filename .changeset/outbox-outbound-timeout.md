---
"@stackra/outbox": minor
---

`EventsRelayConfig.deliveryTimeout` (a `Duration`, default `PT10S`, at most five minutes), how long the cross-app relay waits for a consumer's inbox (ADR 0260 amendment 2026-12-09, STA-3923). `CrossAppRelayService` now sends through `outboundFetch`, once, and takes `EventsRelayConfig` as its last constructor argument; a timeout is still the `timeout` failure and backs off. The lease a tick takes is now computed as a batch at the timeout each plus one (110 seconds at the default), so it grows with the setting; `CROSS_APP_DEFAULTS.lease` and `.timeout` are gone.

Upgrade note: a host that constructs `CrossAppRelayService` by hand passes its `EventsRelayConfig` last (gen wires it, and the manifest lists it). Nothing else changes at the default.
