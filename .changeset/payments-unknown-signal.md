---
"@stackra/payments": patch
---

A payment that moves to `unknown` (its provider's answer was lost) is no longer silent (STA-3964). `PaymentService`
writes a warn log line `payments.payment.unknown` with the reference, provider, connection and operation, and adds one
to the `payment.unknown` counter labelled by provider only. A manual `resolve` now writes one audit entry
(`payments.payment.resolve@1`) with the reference, the state it left and was given, the reason and who resolved it;
the resolution takes an optional typed `actor` for that entry. `Logger`, `Metrics` and `AuditTrail` are read from a new
optional `Container` argument after `agents`, each only when the host binds it, so a host that binds none still boots
and skips that signal; existing call sites are unchanged.
