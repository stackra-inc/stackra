---
"@stackra/errors": minor
"@stackra/locking": minor
"@stackra/app": patch
"@stackra/queue": patch
"@stackra/outbox": patch
"@stackra/workflow": patch
"@stackra/scheduler": patch
"@stackra/gen": patch
---

One retry decision for all background delivery, and lost lock leases are no longer silent (STA-3965).

- `@stackra/errors` adds `retryDecision(error, attempt, plan)` (retry, dead letter or drop) and `failureOf(error)` (the code, plus the message only for a refusal; `internal` for any other error).
- The outbox relay now dead-letters a delivery refused with `retryable: false` at once, instead of retrying it to the attempt limit. A change consumer refused that way stalls at once.
- The Workers queue entry settles each message the handler left after a throw: retried for a retryable or unknown error, acknowledged for a refusal that is not retryable. It no longer calls `batch.retryAll()`. The Workers job and event consumers follow the same rule.
- The queue, the outbox and the workflow engine store `failureOf(error)`, so no row keeps an unknown error's own text.
- `Locks.with` and `Locks.tryWith` hand their work an `AbortSignal` that aborts with the new `LockLeaseLostError` when a lease renewal fails or returns `false`. The loss is logged as `locking.lease_lost` at error level and counted through `Metrics` when bound. The scheduler tick, the outbox relay and the workflow engine stop when it aborts. Gen now passes the `Container` to `Locks`.
