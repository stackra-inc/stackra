---
"@stackra/realtime": minor
---

Fill the Workers realtime target of ADR 0542 (STA-3397). `DurableObjectRealtimeDriver` (`realtime.driver:
durable_object`) publishes each broadcast to the `RealtimeRoomObject` of its channel's audience, which holds the
sockets with the WebSocket hibernation API and delivers to the sessions that may receive it; a principal's own channel
also reaches that principal's subscribers in their tenant objects. `RealtimeRoomObject` serves document rooms with the
same protocol, caps and close codes as `RealtimeRooms`, keeps presence across hibernation, redeems each token once and
closes expired and idle sockets from an alarm. `routeRealtimeUpgrade` opens the token and forwards a WebSocket upgrade
on `realtime.durableObject.path` (and its `/room` path) to the right object. A new `RealtimeTokenSeal` port decides
where a token's claims live, chosen by `realtime.tokenSeal`: `process` (the default) keeps today's in-process tokens,
and `hmac` (`HmacRealtimeTokenSealDriver`, with the `REALTIME_TOKEN_KEY` secret) seals them into the token so any
Workers isolate can redeem it; `durable_object` and `hmac` go together, and a mismatch stops the boot with a
`TypeError` naming both settings. The room key, message check, caps and close codes are now shared pure functions, with
the engine's behaviour as before. `runRealtimeDriverConformance` is filled with its four cases and exported with
`REALTIME_CONFORMANCE_PERMISSION`.
