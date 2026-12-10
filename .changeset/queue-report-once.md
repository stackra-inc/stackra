---
"@stackra/queue": minor
---

A job attempt that fails with anything but a refusal is reported once to the bound `ErrorReporter`, and so is a store or broker failure around a delivery on Workers (STA-3953). The engine queue worker reports the first failure of a run of failed polls, so an outage is one report.
