-- Stackra file contract:
-- Purpose: the twenty-third D1 migration of the registry (STA-3976 F8, the 9 December security audit): `audit_events`
--          becomes append-only. Two triggers abort any UPDATE or DELETE of a row, so neither the Worker, a bug in it,
--          nor a stray `wrangler d1 execute` can rewrite or remove the record of a publish, a dist-tag change, a token
--          exchange or a licence call.
-- Boundary: two triggers, no schema change, no data change. They bind every SQL client of the database, including the
--           Cloudflare dashboard console. A later migration could still drop them (D1 has no separate DDL role), so
--           the export of the log off the platform is tracked with the audit-trail work of STA-3977. Applied by CI
--           with `wrangler d1 migrations apply`; never edited once applied.
-- Runtime: Cloudflare D1 (SQLite)
-- Governing contract: ADR 0453 (decisions 3 and 19, as amended 2026-12-09); STA-3976.

CREATE TRIGGER audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only');
END;

CREATE TRIGGER audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only');
END;
