---
"@stackra/collaboration": patch
---

`openRoom` takes a `streamTimeout` option and reads the room's event stream through `outboundFetch` (ADR 0260 amendment 2026-12-09, STA-3923), once per link. The realtime presence and sync drivers pass `RealtimeConfig.streamTimeout` (the field `@stackra/realtime` adds), so no new config is added here.

Upgrade note: a caller of `openRoom` passes `{ maxBackoff, streamTimeout }`.
