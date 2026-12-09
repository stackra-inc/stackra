---
"@stackra/realtime": minor
---

Tenant channels respect subtrees (STA-3980, ADR 0225 amendment of 2026-12-09). `RealtimeSession.scopePath` marks a session restricted below its tenant; `RealtimeBroadcast.scopePath` carries the record's path, taken from the occurrence's `scopePath` field by `RealtimeBroadcaster` and never sent to the client. `mayReceive` delivers a tenant broadcast to a restricted session only when the record's path is at or below the session's, and never one without a path. Sessions without `scopePath` hear their whole tenant, as before.
