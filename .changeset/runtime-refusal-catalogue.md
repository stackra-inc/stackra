---
"@stackra/gen": minor
"@stackra/repo-checks": minor
"@stackra/cli": patch
---

Every runtime refusal code is in the error-code catalogue (STA-3950). The error-code reference has a Runtime section with a row, a cause and a fix for the code of every `Refusal` subclass under `packages/` (292 codes, grouped by kind), and gen's `ERROR_CODES` carries them with the new tool `runtime`, so `stackra explain payment_unknown` and the MCP's `explain` tool answer for them. `@stackra/repo-checks` adds the `refusal-catalogue` rule (`refusalCatalogueFindings`), which `stackra validate --repository` runs: a refusal with no row, or a row with no refusal, is a finding.
