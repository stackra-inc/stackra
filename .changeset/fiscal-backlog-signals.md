---
"@stackra/fiscal": patch
---

`FiscalService` now reports when it falls behind a tax authority. A submit or poll run that stops at an unreachable
authority logs a `fiscal.submit_stopped` or `fiscal.poll_stopped` warning through an optional `Logger`, and each submit
run sets the `fiscal.pending.oldest_age` gauge per driver and the `fiscal.submit.heartbeat` gauge through optional
`Metrics`, so a backlog nearing a legal reporting deadline (24 hours for ZATCA) can raise an alert. Drivers now send
through `sendToAuthority`, so a network failure becomes the retryable `FiscalAuthorityUnavailableError` with the
original error as its cause instead of an untyped error that failed the whole run.
