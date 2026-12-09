---
"@stackra/repo-checks": minor
---

New structure rule `legacy-request-id-headers` (STA-3949): a member source that names the legacy request id header `x-figentra-request-id` outside the `@stackra/contracts` constant and tests is a finding; from 0.38.0 on, every naming is, so the old header is read nowhere after its one-release window.
