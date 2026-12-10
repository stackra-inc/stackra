---
"@stackra/privacy": minor
---

DSAR export links are short-lived and kept per tenant (STA-3977, F7 of the 9 December security audit; ADR 0189
decision 1 as amended 2026-12-09). `PrivacyConfig.exportTtlDays` (7 by default, 30 at most) is replaced by
`exportTtlHours`, which is 24 by default and 72 at most. `SubjectExportService.archive(export, tenant)` writes the zip
under `<exportFolder>/<tenant id>/`, or under `platform/` for a call in no tenant, and refuses a tenant that is not a
plain id. `ExportSubjectDataAction` passes the call's tenant. `PurgeSubjectExportsAction` now runs hourly and lists
only the folder of the tenant it runs in.

Upgrade note (see the 0.38 note, Data, TLS and secrets): an override of `exportTtlDays` is no longer read, so set `exportTtlHours` instead (`72` for three days).
Zips written before the upgrade sit at the export folder's root. A purge run in no tenant deletes them, or you can
delete `<exportFolder>/*.zip` once. Rerun `stackra gen`, because the purge job's schedule changed.
