---
"@stackra/cli": patch
---

The CLI's own network calls now go through `outboundFetch` with a time from the new `CLI_OUTBOUND_TIMEOUTS` settings: the engine archive host has 60 s to start answering (the download's stall limit still bounds the body), the registry 10 s (`add`, `create`), the testbed's public-IP lookup 5 s and `ops bootstrap-operator`'s environment API 30 s, as it always had (ADR 0260, amendment 2026-12-09, STA-3923). `EngineOptions` takes an optional `timeout`. The local dev-worker cron trigger is a loopback call and is unchanged.

Upgrade note: a command that waited for an archive host or a registry with no limit now fails with `request_timed_out` after the time above; nothing to change unless a mirror is slower, in which case pass `timeout` to `deliverEngine` or serve the mirror closer.
