---
"@stackra/actions": minor
"@stackra/access-log": minor
"@stackra/iam": minor
"@stackra/webhooks": minor
"@stackra/payments": minor
"@stackra/ledger": minor
"@stackra/gen": patch
---

Security and money events now reach the audit trail with a counter each, not only a log line (STA-3958, ADR 0212 amendment of 9 Dec 2026).

- `@stackra/actions`: `recordAuditEvent(container, event, { failClosed })` writes one typed `AuditEvent` through the bound `AuditTrail` and counts it, reading every port from an optional `Container`. `AuditConfig.sampling` sets the share of an event written per deployment. The pipeline audits an action that fails internally as outcome `failed`, code `internal`, and counts it on `action.failed`. `AuditEntry.outcome` and `audit_entry.recorded` accept `failed`.
- `@stackra/iam`: every denial is counted on `iam.denied` by `IamDenialReason` and audited (`iam.denied@1`).
- `@stackra/webhooks`: a rejected signature (`webhook.signature_rejected@1`) and an endpoint disabled by the dead letter (`webhook.endpoint_disabled@1`) are counted and audited.
- `@stackra/payments`: every stored status change is counted and audited (`payment.status_changed@1`), fail closed.
- `@stackra/ledger`: every posting, entry and reversal is counted and audited (`ledger.posted@1`) in the caller's transaction, fail closed, on the running call's tenant chain. `journalOf(Model)` takes the `Container` after `Locks`.
- `@stackra/access-log`: an entry with no tenant joins the platform chain (`PLATFORM_AUDIT_SCOPE_ID`) instead of being dropped; migration `access_log.0005` accepts the outcome `failed`; sink failures are counted on `access_log.write_failed`.
- `@stackra/gen`: the wiring passes the `Container` to `WebhookReceiver` and to each `journalOf(Model)`.
