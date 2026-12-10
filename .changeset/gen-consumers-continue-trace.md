---
"@stackra/gen": minor
---

Every generated consumer continues its producer's trace (STA-3951): the Encore queue and event subscriptions pass the delivered message to `handlers.run` as `consume`, the Encore CronJobs pass `firing`, and the generated `BrokerMessage` mirror gains `traceparent`, `tracestate` and `correlationId`. Run `stackra gen` after upgrading.
