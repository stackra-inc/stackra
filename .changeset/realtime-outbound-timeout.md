---
"@stackra/realtime": minor
---

`RealtimeConfig.streamTimeout` (a `Duration`, default `PT10S`, at most five minutes), how long the event-stream fallback of the `websocket` transport waits for the server's response headers (ADR 0260 amendment 2026-12-09, STA-3923). `WebsocketRealtimeTransportDriver` now takes `RealtimeConfig` in its constructor and fetches through `outboundFetch`, once; a server that does not answer reports `onClose`, and the connection reconnects on its own backoff. `LanRealtimeLocalRelayDriver`'s probe of a peer goes through `outboundFetch` within the existing `localRelayProbeMs`.

Upgrade note: a host that builds the `websocket` transport by hand passes its `RealtimeConfig` (gen wires it, and the manifest lists it).
