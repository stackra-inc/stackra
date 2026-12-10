---
"@stackra/outbox": minor
---

Failures the relay and the inboxes swallowed are now reported once to the bound `ErrorReporter` (STA-3953): a failed delivery (not a refusal), the first failure of a run of failed relay and cross-app relay ticks, a failed receipt on the Workers event consumer (not a refusal), and a fault of the cross-app inbox before its 500.
