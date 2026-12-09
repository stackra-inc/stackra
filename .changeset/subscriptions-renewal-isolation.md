---
"@stackra/subscriptions": patch
---

A renewal sweep no longer stops when one subscription's renewal throws. Each renewal is isolated: the one that threw is logged with its subscription id, counted on `subscriptions.renewal.failed`, reported to the error reporter, and left as it was so the next sweep tries it again, while the rest of the batch still renews. Every sweep logs one summary line with how many renewed, fell past due, were canceled, were skipped (answer pending) and failed. A declined renewal now keeps the provider's decline code on the subscription (`declineCode`), and it is cleared when a later payment succeeds. The logger, metrics and error reporter are read from an optional `Container` argument of `SubscriptionService`, each only when the host binds it, so a host that binds none still boots.
