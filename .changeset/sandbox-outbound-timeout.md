---
"@stackra/sandbox": minor
---

`SandboxConfig.daytona.timeout` (a `Duration`, default `PT30S`, at most five minutes), how long one Daytona control call (create, find, delete, files, preview URL) waits; an `exec` waits for its command's own limit plus 30 seconds (ADR 0260 amendment 2026-12-09, STA-3923). The Daytona driver and the `EgressGateway` now send through `outboundFetch` (the gateway within the existing `sandbox.egress.timeoutMs`, which also still bounds the body read, now as `request_timed_out`), each request once; a `GET` or `DELETE` to Daytona is repeated once after a transient failure.

Upgrade note: `sandbox.daytona` is replaced whole by a host override, so an override that lists `apiUrl` and `egressCidr` only gets the default `timeout` from the schema; nothing to change.
