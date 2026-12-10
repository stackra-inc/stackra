---
"@stackra/access-log": minor
"@stackra/actions": minor
"@stackra/runway": minor
---

Tamper-evident audit by default (ADR 0212, amendment of 2026-12-09; STA-3977 F1, F2 and F6).
`@stackra/access-log` signs every new access and audit chain link with HMAC-SHA-256 under
`STACKRA_AUDIT_CHAIN_KEY` and stores the key id (`access_log.0005`); a deployed environment refuses an empty key,
and `STACKRA_AUDIT_CHAIN_KEY_PREVIOUS` verifies links signed before a rotation. The `access_log.0006` migration makes
both tables refuse TRUNCATE and any DELETE outside the new purge functions, which keep at least 90 days (access) or
365 days (audit), and revokes UPDATE, DELETE and TRUNCATE from every role but the owner. New jobs:
`PurgeAuditLogAction` enforces `auditRetentionDays` (now 2555 days by default, at least 365) and
`VerifyAuditChainsAction` verifies both chains nightly and fails with `audit_chain_broken`. `PostgresAuditTrailDriver`
writes platform actions (calls in no tenant) into the platform's chain (`STACKRA_COMMAND_AUDIT_SCOPE`, else the
registry's operations tenant) and fails boot in a deployed environment with neither
(`platform_audit_scope_missing`). `@stackra/actions` redacts `ctx.audit` fields with the logger's redaction and caps
them at 8 KiB (`actions.audit.redactFields`, `actions.audit.maxFieldsBytes`). `@stackra/runway` declares
`STACKRA_AUDIT_CHAIN_KEY` (`hmac-key`) in every vault layout. See the 0.38 upgrade note (Audit changes 1 to 3); changes 1 and 2 stop a deployed service from booting until the chain key and the platform audit chain exist.
