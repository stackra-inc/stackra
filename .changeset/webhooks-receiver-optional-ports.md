---
"@stackra/webhooks": patch
---

`WebhookReceiver` reads the host's `Logger` and `Metrics` from an optional trailing `Container`, each only when bound, instead of taking them as constructor parameters (STA-4029). Wiring lists every constructor parameter as a required token, so an app or test that binds no `Metrics` failed to build the receiver, and `deliverWebhook` threw `UnresolvedPortError`.
