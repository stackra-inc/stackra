---
"@stackra/actions": patch
---

A refused call whose audit entry cannot be written still answers its refusal (STA-3953). The audit failure is logged as `actions.refusal_audit_failed` and reported once to the bound `ErrorReporter`, instead of replacing the refusal.
