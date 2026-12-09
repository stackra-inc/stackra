---
"@stackra/csp": minor
---

`CspConfig` (`csp`) now refuses report-only mode and a short HSTS max-age in a deployed environment (STA-3920). When
`STACKRA_ENVIRONMENT` is `preview`, `staging` or `production`, `reportOnly: true` (a report-only policy enforces nothing,
`frame-ancestors` included) and an `hstsMaxAgeSeconds` under one year (31,536,000) fail boot with a `ConfigInvalidError`
that names the field and the value to set (`config.csp.reportOnly`, `config.csp.hstsMaxAgeSeconds`). A dated waiver,
`waiver: { reason, until: "YYYY-MM-DD" }`, lifts both through the end of its `until` day (UTC); an expired waiver waives
nothing. Dev and test take any value. New `CspOptions.environment` (read from `STACKRA_ENVIRONMENT` only), `CspOptions.waiver`
and the `CspWaiver` type. Upgrade note: "Upgrade to 0.37", change 8.
