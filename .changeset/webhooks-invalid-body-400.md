---
"@stackra/webhooks": patch
"@stackra/gen": patch
---

A signed inbound webhook whose body is not valid JSON is now refused with `WebhookPayloadInvalidError` (400, never retried) instead of a raw `SyntaxError` that answered 500 and made the provider retry forever. `WebhookReceiver` takes optional `Logger` and `Metrics` and, when they are bound, counts and logs failed signatures, unreadable bodies and unrouted event types (labelled by provider only, never with the body). The generated webhook route now calls `WebhookReceiver.assertRouted` when it is built, so an Integration with no registered webhook event stops the service at boot; the request path answers such an Integration 404 instead of throwing a `TypeError`.
