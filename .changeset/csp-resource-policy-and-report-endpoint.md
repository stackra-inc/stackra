---
"@stackra/csp": minor
---

`securityHeaders` adds `Cross-Origin-Resource-Policy`, `same-site` by default, and `CspConfig` (`csp`) gains `crossOriginResourcePolicy` (`same-origin`, `same-site` or `cross-origin`) and `reportEndpoint` (empty, an `https://` URL or an absolute path). With an endpoint set, `contentSecurityPolicy` ends the policy with `report-uri <endpoint>; report-to csp` and `securityHeaders` adds `Reporting-Endpoints: csp="<endpoint>"`, so violations reach a collector. A host that serves assets to other sites sets `crossOriginResourcePolicy: cross-origin` (STA-3979, F9 of the 2026-12-09 security audit).
