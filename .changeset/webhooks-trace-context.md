---
"@stackra/webhooks": minor
---

The webhook receiver writes the inbound call's correlation id, `traceparent` and `tracestate` onto the event it records, and an outbound https delivery sends the `traceparent` and `tracestate` of the span it is sent from (STA-3951).
